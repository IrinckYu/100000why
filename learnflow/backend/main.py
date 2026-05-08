from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .api import generate_once, generate_syllabus
from .prompts import prompt_for_state


BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR.parent / "frontend"

app = FastAPI(title="100000why LearnFlow")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class Chapter(BaseModel):
    id: str
    title: str
    goal: str
    keywords: list[str] = Field(default_factory=list)


class SyllabusRequest(BaseModel):
    topic: str


class GenerateRequest(BaseModel):
    topic: str
    chapter: Chapter
    state: Literal["TEACHING", "RESOURCE", "QUIZ_OBJ", "QUIZ_OPEN"]
    messages: list[Message]
    feedback: bool = False


@app.post("/api/syllabus")
async def create_syllabus(payload: SyllabusRequest):
    try:
        return {"chapters": await generate_syllabus(payload.topic)}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/api/generate")
async def create_generation(payload: GenerateRequest):
    try:
        system_prompt = prompt_for_state(
            payload.topic,
            payload.chapter.model_dump(),
            payload.state,
            payload.feedback,
        )
        text = await generate_once([message.model_dump() for message in payload.messages], system_prompt)
        return {"text": text}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/api/health")
async def health():
    return {"ok": True}


app.mount("/components", StaticFiles(directory=FRONTEND_DIR / "components"), name="components")
app.mount("/assets", StaticFiles(directory=FRONTEND_DIR), name="assets")


@app.get("/")
async def index():
    return FileResponse(FRONTEND_DIR / "index.html")


@app.get("/{path:path}")
async def frontend_fallback(path: str):
    target = FRONTEND_DIR / path
    if target.is_file():
        return FileResponse(target)
    return FileResponse(FRONTEND_DIR / "index.html")
