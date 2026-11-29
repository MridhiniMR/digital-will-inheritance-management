import os
from fastapi import FastAPI, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field
import chromadb
from chromadb.utils import embedding_functions

security = HTTPBearer(auto_error=False)
VECTOR_API_TOKEN = os.getenv("VECTOR_API_TOKEN")
if not VECTOR_API_TOKEN or len(VECTOR_API_TOKEN) < 32:
    raise RuntimeError("VECTOR_API_TOKEN must be configured with at least 32 characters.")

def require_vector_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    import secrets
    if credentials is None or not secrets.compare_digest(credentials.credentials, VECTOR_API_TOKEN):
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")
    return True

app = FastAPI(title="Digital Will Vector Notes API", version="1.0.0")
data_dir=os.getenv("CHROMA_DATA_DIR","./chroma_data")
os.makedirs(data_dir,exist_ok=True)
client=chromadb.PersistentClient(path=data_dir)
embedding=embedding_functions.SentenceTransformerEmbeddingFunction(model_name="all-MiniLM-L6-v2")
collection=client.get_or_create_collection(name="will_notes",embedding_function=embedding,
 metadata={"description":"Fictional non-sensitive demonstration notes"})
class NoteIn(BaseModel):
 note_id:str=Field(min_length=1,max_length=100)
 will_id:int
 title:str=Field(min_length=1,max_length=150)
 text:str=Field(min_length=1,max_length=4000)
@app.get("/health")
def health(_: bool = Depends(require_vector_token)):return {"status":"ok","count":collection.count()}
@app.post("/notes")
def create_note(n:NoteIn, _: bool = Depends(require_vector_token)):
 if collection.get(ids=[n.note_id])["ids"]:raise HTTPException(409,"note_id already exists")
 collection.add(ids=[n.note_id],documents=[n.text],metadatas=[{"will_id":n.will_id,"title":n.title}])
 return {"message":"indexed","note_id":n.note_id}
@app.get("/notes/{note_id}")
def read_note(note_id:str, _: bool = Depends(require_vector_token)):
 r=collection.get(ids=[note_id],include=["documents","metadatas"])
 if not r["ids"]:raise HTTPException(404,"note not found")
 return {"note_id":r["ids"][0],"text":r["documents"][0],"metadata":r["metadatas"][0]}
@app.put("/notes/{note_id}")
def update_note(note_id:str,n:NoteIn, _: bool = Depends(require_vector_token)):
 if n.note_id!=note_id:raise HTTPException(400,"path/body note ID mismatch")
 if not collection.get(ids=[note_id])["ids"]:raise HTTPException(404,"note not found")
 collection.update(ids=[note_id],documents=[n.text],metadatas=[{"will_id":n.will_id,"title":n.title}])
 return {"message":"updated","note_id":note_id}
@app.delete("/notes/{note_id}")
def delete_note(note_id:str, _: bool = Depends(require_vector_token)):
 if not collection.get(ids=[note_id])["ids"]:raise HTTPException(404,"note not found")
 collection.delete(ids=[note_id]);return {"message":"deleted","note_id":note_id}
@app.get("/search")
def search(q:str,limit:int=5, _: bool = Depends(require_vector_token)):
 if not q.strip():raise HTTPException(400,"q cannot be empty")
 r=collection.query(query_texts=[q],n_results=max(1,min(limit,10)),include=["documents","metadatas","distances"])
 return {"query":q,"results":[{"note_id":r["ids"][0][i],"text":r["documents"][0][i],"metadata":r["metadatas"][0][i],"distance":r["distances"][0][i]} for i in range(len(r["ids"][0]))]}
