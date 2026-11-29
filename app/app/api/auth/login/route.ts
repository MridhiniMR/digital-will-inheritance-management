import {NextResponse} from "next/server";
import bcrypt from "bcryptjs";
import pool from "@/lib/db";
import {RowDataPacket} from "mysql2";
import {createSession} from "@/lib/auth";
type LoginRow=RowDataPacket&{user_id:number;email:string;password_hash:string;role:"USER"|"ADMIN";account_status:string};
export async function POST(req:Request){
 try{
  const b=await req.json();const email=String(b.email??"").trim().toLowerCase();const password=String(b.password??"");
  const [rows]=await pool.execute<LoginRow[]>("SELECT u.user_id,ue.email,u.password_hash,r.role,r.account_status FROM USER_EMAIL ue JOIN `USER` u ON u.user_id=ue.user_id JOIN APP_USER_ROLE r ON r.user_id=u.user_id WHERE ue.email=? LIMIT 1",[email]);
  const u=rows[0];if(!u||u.account_status!=="ACTIVE"||!(await bcrypt.compare(password,u.password_hash)))return NextResponse.json({error:"Invalid email or password."},{status:401});
  await createSession({userId:u.user_id,email:u.email,role:u.role});return NextResponse.json({message:"Login successful",role:u.role});
 }catch(e){console.error(e);return NextResponse.json({error:"Login failed; check server/database setup."},{status:500})}
}
