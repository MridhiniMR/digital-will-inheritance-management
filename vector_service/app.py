import os
import sys
import types

# Ensure compatibility on Windows platforms where cygrpc native DLL may be policy-restricted
try:
    m = types.ModuleType("opentelemetry.exporter.otlp.proto.grpc.trace_exporter")
    m.OTLPSpanExporter = object
    sys.modules["opentelemetry.exporter.otlp.proto.grpc.trace_exporter"] = m
except Exception:
    pass

os.environ["ANONYMIZED_TELEMETRY"] = "False"

from typing import Optional

from fastapi import FastAPI, HTTPException, Depends, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
import chromadb
from chromadb.utils import embedding_functions
from dotenv import load_dotenv
load_dotenv()
security = HTTPBearer(auto_error=False)
VECTOR_API_TOKEN = os.getenv("VECTOR_API_TOKEN")
if not VECTOR_API_TOKEN or len(VECTOR_API_TOKEN) < 32:
    raise RuntimeError("VECTOR_API_TOKEN must be configured with at least 32 characters.")

def require_vector_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    import secrets
    if credentials is None or not secrets.compare_digest(credentials.credentials, VECTOR_API_TOKEN):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return True

app = FastAPI(title="Digital Will Vector & Semantic Search API", version="2.0.0")

data_dir = os.getenv("CHROMA_DATA_DIR", "./chroma_data")
os.makedirs(data_dir, exist_ok=True)
client = chromadb.PersistentClient(path=data_dir)

# Uses ChromaDB's built-in ONNX all-MiniLM-L6-v2 embedding function (avoids torch native DLLs)
embedding = embedding_functions.DefaultEmbeddingFunction()
collection = client.get_or_create_collection(
    name="will_notes",
    embedding_function=embedding,
    metadata={"description": "Digital Will content summaries, clauses, and semantic notes"}
)

class NoteIn(BaseModel):
    note_id: str = Field(min_length=1, max_length=100)
    will_id: int
    title: str = Field(min_length=1, max_length=150)
    text: str = Field(min_length=1, max_length=10000)

class WillIndexIn(BaseModel):
    will_id: int
    version_id: Optional[int] = None
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1)
    user_id: Optional[int] = None

@app.get("/health")
def health(_: bool = Depends(require_vector_token)):
    return {
        "status": "ok",
        "collection": "will_notes",
        "total_documents": collection.count()
    }

@app.post("/notes")
def create_note(n: NoteIn, _: bool = Depends(require_vector_token)):
    existing = collection.get(ids=[n.note_id])["ids"]
    if existing:
        raise HTTPException(409, "note_id already exists; use PUT or /notes/upsert")
    collection.add(
        ids=[n.note_id],
        documents=[n.text],
        metadatas=[{"will_id": n.will_id, "title": n.title}]
    )
    return {"message": "indexed", "note_id": n.note_id}

@app.post("/notes/upsert")
def upsert_note(n: NoteIn, _: bool = Depends(require_vector_token)):
    collection.upsert(
        ids=[n.note_id],
        documents=[n.text],
        metadatas=[{"will_id": n.will_id, "title": n.title}]
    )
    return {"message": "upserted", "note_id": n.note_id}

@app.post("/index_will")
def index_will(payload: WillIndexIn, _: bool = Depends(require_vector_token)):
    """Indexes a will version document content into ChromaDB with semantic embeddings."""
    doc_id = f"will_{payload.will_id}_v{payload.version_id or 1}"
    full_text = f"Title: {payload.title}\n\nContent: {payload.content}"
    
    metadata = {
        "will_id": payload.will_id,
        "title": payload.title,
    }
    if payload.version_id:
        metadata["version_id"] = payload.version_id
    if payload.user_id:
        metadata["user_id"] = payload.user_id

    collection.upsert(
        ids=[doc_id],
        documents=[full_text],
        metadatas=[metadata]
    )
    return {
        "message": "Will indexed successfully in vector store",
        "doc_id": doc_id,
        "will_id": payload.will_id
    }

@app.get("/notes/{note_id}")
def read_note(note_id: str, _: bool = Depends(require_vector_token)):
    r = collection.get(ids=[note_id], include=["documents", "metadatas"])
    if not r["ids"]:
        raise HTTPException(404, "note not found")
    return {"note_id": r["ids"][0], "text": r["documents"][0], "metadata": r["metadatas"][0]}

@app.put("/notes/{note_id}")
def update_note(note_id: str, n: NoteIn, _: bool = Depends(require_vector_token)):
    if n.note_id != note_id:
        raise HTTPException(400, "path/body note ID mismatch")
    if not collection.get(ids=[note_id])["ids"]:
        raise HTTPException(404, "note not found")
    collection.update(
        ids=[note_id],
        documents=[n.text],
        metadatas=[{"will_id": n.will_id, "title": n.title}]
    )
    return {"message": "updated", "note_id": note_id}

@app.delete("/notes/{note_id}")
def delete_note(note_id: str, _: bool = Depends(require_vector_token)):
    if not collection.get(ids=[note_id])["ids"]:
        raise HTTPException(404, "note not found")
    collection.delete(ids=[note_id])
    return {"message": "deleted", "note_id": note_id}

@app.get("/wills/{will_id}")
def get_will_notes(will_id: int, _: bool = Depends(require_vector_token)):
    r = collection.get(where={"will_id": will_id}, include=["documents", "metadatas"])
    items = []
    for i in range(len(r["ids"])):
        items.append({
            "note_id": r["ids"][i],
            "text": r["documents"][i],
            "metadata": r["metadatas"][i]
        })
    return {"will_id": will_id, "items": items, "count": len(items)}

@app.get("/search")
def search(
    q: str,
    will_id: Optional[int] = Query(None, description="Optional will_id to scope the search"),
    limit: int = 5,
    _: bool = Depends(require_vector_token)
):
    if not q.strip():
        raise HTTPException(400, "q cannot be empty")
    
    where_filter = {"will_id": will_id} if will_id is not None else None
    
    total = collection.count()
    if total == 0:
        return {"query": q, "results": []}

    n_results = max(1, min(limit, total))
    kwargs = {
        "query_texts": [q],
        "n_results": n_results,
        "include": ["documents", "metadatas", "distances"]
    }
    if where_filter:
        kwargs["where"] = where_filter

    r = collection.query(**kwargs)
    
    results = []
    if r["ids"] and len(r["ids"][0]) > 0:
        for i in range(len(r["ids"][0])):
            dist = r["distances"][0][i] if "distances" in r and r["distances"] else 0.0
            # Convert ChromaDB L2 distance (for normalized embeddings, d^2 = 2*(1 - cos_sim)) to similarity %
            sim = round(max(0.0, min(100.0, (1.0 - dist / 2.0) * 100)), 1)
            results.append({
                "note_id": r["ids"][0][i],
                "text": r["documents"][0][i],
                "metadata": r["metadatas"][0][i],
                "distance": dist,
                "similarity_score": sim
            })
    return {"query": q, "results": results, "count": len(results)}
