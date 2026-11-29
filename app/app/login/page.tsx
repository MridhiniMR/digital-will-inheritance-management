"use client";
import {useState} from "react";
export default function LoginPage(){const [message,setMessage]=useState("");
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);
 const r=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:f.get("email"),password:f.get("password")})});
 const d=await r.json();if(r.ok)window.location.href="/dashboard";else setMessage(d.error||"Login failed");}
 return <main><h1>Login</h1><div className="card"><form onSubmit={submit}><label>Email<input name="email" type="email" required/></label>
 <label>Password<input name="password" type="password" required/></label><button>Login</button></form><p>{message}</p></div></main>}
