import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { asText, isValidEmail, readFormRequest } from "@/lib/formRequest"

export async function POST(req: Request) {
  try {
    const request = await readFormRequest(req, "newsletter", { perIp: 10, total: 60 })
    if (!request.ok) return request.response

    // Honeypot (bots)
    if (request.data.website) return NextResponse.json({ success: true })

    const email = asText(request.data.email)
    if (!email) return NextResponse.json({ error: "Missing email" }, { status: 400 })
    if (!isValidEmail(email)) return NextResponse.json({ error: "Invalid email" }, { status: 400 })

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anonKey) return NextResponse.json({ error: "Newsletter is not available" }, { status: 500 })
    const supabase = createClient(url, anonKey)

    const { error } = await supabase.from("newsletter").insert({ email })
    // 23505 = already subscribed; answer the same so addresses cannot be probed.
    if (error && error.code !== "23505") throw error
    return NextResponse.json({ success: true })
  } catch (err) {
    // Details stay in the server log; clients must not see database errors.
    console.error("Newsletter error:", err)
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
