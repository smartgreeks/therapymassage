import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { asText, isValidEmail, readFormRequest } from "@/lib/formRequest"

export async function POST(req: Request) {
  try {
    const request = await readFormRequest(req, "contact", { perIp: 5, total: 60 })
    if (!request.ok) return request.response

    // Honeypot (bots)
    if (request.data.website) return NextResponse.json({ success: true })

    const name = asText(request.data.name)
    const email = asText(request.data.email)
    const message = asText(request.data.message)
    const hasPhone = request.data.phone !== undefined && request.data.phone !== null && request.data.phone !== ""
    const phone = hasPhone ? asText(request.data.phone) : null

    const phoneRe = /^[+\d][\d\s()-]{6,}$/
    if (!name || !email || !message) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 })
    }
    if (name.length > 100) return NextResponse.json({ error: "Invalid name" }, { status: 400 })
    if (!isValidEmail(email)) return NextResponse.json({ error: "Invalid email" }, { status: 400 })
    if (hasPhone && (!phone || phone.length > 30 || !phoneRe.test(phone))) {
      return NextResponse.json({ error: "Invalid phone" }, { status: 400 })
    }
    if (message.length < 5 || message.length > 2000) return NextResponse.json({ error: "Invalid message" }, { status: 400 })

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (url && anonKey) {
      const supabase = createClient(url, anonKey)
      const { error } = await supabase.from("contacts").insert({ name, email, phone, message })
      if (error) throw error
    }
    // Even if supabase is not configured, we return success to keep UX smooth.
    return NextResponse.json({ success: true })
  } catch (err) {
    // Details stay in the server log; clients must not see database errors.
    console.error("Contact form error:", err)
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
