import {NextResponse} from "next/server";
import pool from "@/lib/db";
import {getSession} from "@/lib/auth";
import {ResultSetHeader,RowDataPacket} from "mysql2";
type WillRow=RowDataPacket&{will_id:number;will_title:string;status:string;created_at:string;current_version_id:number|null};
export async function GET(){
 const user=await getSession();if(!user)return NextResponse.json({error:"Please log in."},{status:401});
 try{
  const sql=user.role==="ADMIN"?"SELECT will_id,will_title,status,created_at,current_version_id FROM WILL ORDER BY created_at DESC":"SELECT will_id,will_title,status,created_at,current_version_id FROM WILL WHERE user_id=? ORDER BY created_at DESC";
  const [rows]=user.role==="ADMIN"?await pool.execute<WillRow[]>(sql):await pool.execute<WillRow[]>(sql,[user.userId]);
  return NextResponse.json({wills:rows});
 }catch(e){console.error(e);return NextResponse.json({error:"Could not load wills."},{status:500})}
}
export async function POST(req:Request){
 const user=await getSession();if(!user)return NextResponse.json({error:"Please log in."},{status:401});
 let conn;
 try{
  const body=await req.json();const title=String(body.title??"").trim();
  if(!title||title.length>150)return NextResponse.json({error:"Title must be 1–150 characters."},{status:400});
  conn=await pool.getConnection();await conn.beginTransaction();
  const [w]=await conn.execute<ResultSetHeader>("INSERT INTO WILL(user_id,will_title,status) VALUES(?,?,'DRAFT')",[user.userId,title]);
  const [v]=await conn.execute<ResultSetHeader>("INSERT INTO WILL_VERSION(will_id,version_number,version_status,content_summary,change_notes) VALUES(?,1,'DRAFT','Initial draft','Created in web app')",[w.insertId]);
  await conn.execute("UPDATE WILL SET current_version_id=? WHERE will_id=? AND user_id=?",[v.insertId,w.insertId,user.userId]);
  await conn.commit();
  try {
    const vUrl = process.env.VECTOR_SERVICE_URL;
    const vToken = process.env.VECTOR_API_TOKEN;
    if (vUrl && vToken) {
      void fetch(`${vUrl}/index_will`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${vToken}` },
        body: JSON.stringify({ will_id: w.insertId, version_id: v.insertId, title, content: "Initial draft created in web app", user_id: user.userId })
      }).catch(() => {});
    }
  } catch {}
  return NextResponse.json({message:"Will draft created",willId:w.insertId},{status:201});
 }catch(e){
  if(conn){try{await conn.rollback()}catch(rollbackError){console.error("Rollback failed; connection may need disposal",rollbackError)}}
  console.error(e);return NextResponse.json({error:"Could not create will."},{status:500})
 }finally{conn?.release()}
}
