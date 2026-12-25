import {NextResponse} from "next/server";
import bcrypt from "bcryptjs";
import pool from "@/lib/db";
import {ResultSetHeader} from "mysql2";

export async function POST(req:Request){
 let conn;
 try{
  const body=await req.json();const firstName=String(body.firstName??"").trim();const lastName=String(body.lastName??"").trim();
  const email=String(body.email??"").trim().toLowerCase();const phone=String(body.phone??"").trim();const password=String(body.password??"");
  if(!firstName||firstName.length>80||!lastName||lastName.length>80||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<10||password.length>128||phone.length>25)
   return NextResponse.json({error:"Enter valid names, email, optional phone (max 25 characters), and a 10–128 character password."},{status:400});
  conn=await pool.getConnection();await conn.beginTransaction();
  const hash=await bcrypt.hash(password,12);
  const [u]=await conn.execute<ResultSetHeader>("INSERT INTO `USER`(first_name,last_name,password_hash) VALUES(?,?,?)",[firstName,lastName,hash]);
  await conn.execute("INSERT INTO USER_EMAIL(user_id,email) VALUES(?,?)",[u.insertId,email]);
  if(phone) await conn.execute("INSERT INTO USER_PHONE(user_id,phone) VALUES(?,?)",[u.insertId,phone]);
  await conn.execute("INSERT INTO APP_USER_ROLE(user_id,role,account_status) VALUES(?,'USER','ACTIVE')",[u.insertId]);
  await conn.execute(
    `UPDATE BENEFICIARY b
     JOIN BENEFICIARY_EMAIL be ON b.beneficiary_id = be.beneficiary_id
     SET b.user_id = ?
     WHERE be.email = ? AND b.user_id IS NULL`,
    [u.insertId, email]
  );
  await conn.commit();return NextResponse.json({message:"Account created. You can log in.",userId:u.insertId},{status:201});
 }catch(e){if(conn)await conn.rollback();const code=(e as {code?:string})?.code;if(code==="ER_DUP_ENTRY")return NextResponse.json({error:"This email is already registered."},{status:409});console.error(e);return NextResponse.json({error:"Registration failed; check server/database setup."},{status:500})}
 finally{conn?.release()}
}
