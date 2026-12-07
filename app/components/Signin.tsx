'use client';
import { signIn } from '@/lib/auth-client'
import React from 'react'

export default function SigninButton() {
  return (
    <button className="h-[50px] rounded-xl active:shadow-active transition-all duration-200 hover:shadow-hover w-[300px] text-xl font-semibold text-white bg-black" onClick={() => signIn.social({ provider: "google" })}>Sign in with Google</button>
  )
}
