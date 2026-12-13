"""In-memory relay for a single process. The host remains the game authority."""
import asyncio
import json
import os
import secrets
import signal
import ssl
import time
from pathlib import Path

from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
TTL = 5 * 3600
MAX_ROOMS = 5
rooms = {}
attempts = {}


def allow_attempt(ip):
    now = time.monotonic()
    for key, (start, _) in list(attempts.items()):
        if now - start >= 60:
            del attempts[key]
    if len(attempts) >= 1024 and ip not in attempts:
        return False
    start, count = attempts.get(ip, (now, 0))
    attempts[ip] = start, count + 1
    return count < 30


async def send(ws, **data):
    await ws.send(json.dumps(data, separators=(",", ":")))


class Room:
    def __init__(self, host):
        self.host = host
        self.guests = {}
        self.next_id = 0
        self.code = ""
        self.locked = False

    async def renew(self):
        code = self.code
        while not code or code in rooms:
            code = "".join(secrets.choice(ALPHABET) for _ in range(8))
        rooms.pop(self.code, None)
        self.code = code
        rooms[code] = self
        self.expires = time.monotonic() + TTL
        await send(self.host, type="invitation", code=code, ttl=TTL)

    async def from_host(self, msg):
        kind = msg.get("type")
        if kind == "lock":
            self.locked = True
            return
        if kind == "renew" and not self.locked and time.monotonic() >= self.expires:
            await self.renew()
            return
        key = msg.get("id")
        if type(key) is not int or key not in self.guests:
            return
        guest = self.guests[key]
        if kind == "state" and isinstance(msg.get("state"), dict):
            try:
                await send(guest, type="state", state=msg["state"])
            except ConnectionClosed:
                pass
        elif kind == "reject" or (kind == "kick" and not self.locked):
            self.guests.pop(key)
            if kind == "kick":
                await self.renew()
            await guest.close(4003 if kind == "kick" else 4004)


async def messages(ws, max_rate, limit):
    start = time.monotonic()
    count = 0
    while True:
        raw = await asyncio.wait_for(ws.recv(), timeout=18)
        now = time.monotonic()
        if now - start >= 1:
            start, count = now, 0
        count += 1
        if not isinstance(raw, str) or len(raw) > limit or count > max_rate:
            await ws.close(4008)
            return
        if raw != "pulse":
            msg = json.loads(raw)
            if isinstance(msg, dict):
                yield msg


async def handle(ws):
    if ws.request.path != "/gongzhu" or not allow_attempt(ws.remote_address[0]):
        return await ws.close(4008)
    try:
        raw = await asyncio.wait_for(ws.recv(), timeout=6)
        if not isinstance(raw, str) or len(raw) > 512:
            return await ws.close(4008)
        hello = json.loads(raw)
        if not isinstance(hello, dict):
            return await ws.close(4008)
        if hello.get("type") == "create":
            if len(rooms) >= MAX_ROOMS:
                return await ws.close(4005)
            room = Room(ws)
            try:
                await room.renew()
                async for msg in messages(ws, 80, 32768):
                    await room.from_host(msg)
            finally:
                rooms.pop(room.code, None)
                await asyncio.gather(*(g.close(4006) for g in room.guests.values()))
            return

        code = hello.get("code")
        if hello.get("type") != "join" or not isinstance(code, str):
            return await ws.close(4001)
        room = rooms.get(code)
        if not room or time.monotonic() >= room.expires:
            return await ws.close(4001)
        if room.locked:
            return await ws.close(4004)
        if len(room.guests) >= 3:
            return await ws.close(4002)
        room.next_id += 1
        key = room.next_id
        room.guests[key] = ws
        try:
            await send(room.host, type="join", id=key, name=hello.get("name"), avatar=hello.get("avatar"))
            async for msg in messages(ws, 10, 512):
                if room.guests.get(key) is not ws:
                    break
                if msg.get("action") in ("ready", "sell", "play"):
                    await send(room.host, type="move", id=key, move=msg)
        finally:
            if room.guests.pop(key, None) is ws:
                await send(room.host, type="leave", id=key)
    except (ConnectionClosed, TimeoutError, ValueError, RecursionError):
        return


async def main():
    origins = os.getenv("GONGZHU_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    directory = os.getenv("GONGZHU_TLS")
    context = None
    if directory:
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        def load():
            context.load_cert_chain(Path(directory)/"fullchain.pem", Path(directory)/"privkey.pem")
        load()
        asyncio.get_running_loop().add_signal_handler(signal.SIGHUP, load)

    async with serve(handle, "0.0.0.0" if directory else "127.0.0.1", 443 if directory else 8765,
                     ssl=context, origins=origins, max_size=32768, max_queue=8, compression=None,
                     open_timeout=6, ping_interval=10, ping_timeout=10, close_timeout=2):
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
