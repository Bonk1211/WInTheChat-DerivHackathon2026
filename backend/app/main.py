from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.routers import analysis, trades, content, chat, users, auth, image, video, events, memory, speech, podcast, finnhub, linkedin, scalper, investor, simulation
from backend.app.ws.manager import ws_router

app = FastAPI(title="WInTheChat", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(analysis.router, prefix="/api")
app.include_router(trades.router, prefix="/api")
app.include_router(content.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(image.router, prefix="/api")
app.include_router(video.router, prefix="/api")
app.include_router(events.router, prefix="/api")
app.include_router(memory.router, prefix="/api")
app.include_router(speech.router, prefix="/api")
app.include_router(linkedin.router, prefix="/api")
app.include_router(podcast.router, prefix="/api")
app.include_router(finnhub.router, prefix="/api")
app.include_router(scalper.router, prefix="/api")
app.include_router(investor.router, prefix="/api")
app.include_router(simulation.router, prefix="/api")
app.include_router(ws_router)


@app.get("/health")
async def health():
    return {"status": "ok", "service": "winthechat-backend", "version": "0.1.0"}
