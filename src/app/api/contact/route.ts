import { NextResponse } from "next/server"
import nodemailer from "nodemailer"

export const runtime = "nodejs"

const EMAIL = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/

function field(value: unknown, max: number): string | null {
  if (value === undefined || value === null) return ""
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed.length > max ? null : trimmed
}

const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ")

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== "object") {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  // Spam trap: the "website" input is hidden from people, so only bots fill it in.
  if (body.website) return NextResponse.json({ ok: true })

  const name = field(body.name, 200)
  const email = field(body.email, 320)
  const phone = field(body.phone, 50)
  const projectType = field(body.projectType, 50)
  const message = field(body.message, 5000)

  if (!name || !email || !EMAIL.test(email) || !message || phone === null || projectType === null) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  const { SMTP_USER, SMTP_PASS } = process.env
  if (!SMTP_USER || !SMTP_PASS) {
    console.error("Contact form: SMTP_USER or SMTP_PASS is not set")
    return NextResponse.json({ ok: false }, { status: 500 })
  }

  const port = Number(process.env.SMTP_PORT || 465)

  try {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtppro.zoho.in",
      port,
      secure: port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 8000,
    })

    await transport.sendMail({
      from: { name: "genengg.com contact form", address: SMTP_USER },
      to: process.env.CONTACT_TO || "bala@genengg.com",
      replyTo: { name: oneLine(name), address: email },
      subject: `Website enquiry from ${oneLine(name)}`,
      text: [
        `Name: ${oneLine(name)}`,
        `Email: ${email}`,
        `Phone: ${oneLine(phone) || "-"}`,
        `Project type: ${oneLine(projectType) || "-"}`,
        "",
        message,
      ].join("\n"),
    })
  } catch (error) {
    console.error("Contact form: sending failed", error)
    return NextResponse.json({ ok: false }, { status: 502 })
  }

  return NextResponse.json({ ok: true })
}
