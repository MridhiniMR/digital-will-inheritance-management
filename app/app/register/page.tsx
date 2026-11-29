"use client";
import {useState} from "react";
export default function RegisterPage(){
 const [message,setMessage]=useState("");
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);
 const r=await fetch("/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({firstName:f.get("firstName"),lastName:f.get("lastName"),email:f.get("email"),phone:f.get("phone"),password:f.get("password")})});
 const d=await r.json();setMessage(d.message||d.error||"Done");}
 return <main><h1>Register</h1><div className="card"><form onSubmit={submit}>
 <label>First name<input name="firstName" maxLength={80} required/></label><label>Last name<input name="lastName" maxLength={80} required/></label>
 <label>Email<input name="email" type="email" required/></label><label>Phone (optional)<input name="phone"/></label>
 <label>Password (10–128 characters)<input name="password" type="password" minLength={10} maxLength={128} required/></label>
 <button>Create account</button></form><p>{message}</p></div></main>;
}
