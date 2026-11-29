import type {Metadata} from "next";
import Link from "next/link";
import "./globals.css";
export const metadata:Metadata={title:"Digital Will Management",description:"DBMS mini-project"};
export default function RootLayout({children}:{children:React.ReactNode}) {
 return <html lang="en"><body><header><strong>Digital Will & Inheritance Management</strong><nav style={{marginTop:10}}>
 <Link href="/">Home</Link><Link href="/register">Register</Link><Link href="/login">Login</Link><Link href="/dashboard">Dashboard</Link>
 </nav></header>{children}</body></html>;
}
