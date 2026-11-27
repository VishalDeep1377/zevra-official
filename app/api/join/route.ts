import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const VALID_INTERESTS = new Set([
  "Artificial intelligence",
  "Software development",
  "Research",
  "Not sure yet",
]);

export async function POST(request: Request) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: "Server database configuration is missing." },
      { status: 500 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const registerNumber = String(body.registerNumber ?? "").trim().toUpperCase();
  const programme = String(body.programme ?? "").trim();
  const interest = String(body.interest ?? "").trim();

  if (!name || !email || !registerNumber || !programme || !interest) {
    return NextResponse.json(
      { error: "Please fill out all required fields." },
      { status: 400 }
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 }
    );
  }

  if (!VALID_INTERESTS.has(interest)) {
    return NextResponse.json(
      { error: "Please choose a valid area of interest." },
      { status: 400 }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await supabase.from("member_applications").insert({
    name,
    email,
    register_number: registerNumber,
    programme,
    interest,
  });

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "An application with this email or register number already exists." },
        { status: 409 }
      );
    }
    console.error("[/api/join] Supabase insert error:", error.message);
    return NextResponse.json(
      { error: "Unable to save your application right now. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    { ok: true, message: "Application received." },
    { status: 201 }
  );
}
