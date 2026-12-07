// app/auth/page.tsx (Server Component)

import { auth } from "@/lib/auth";
import { headers } from "next/headers";

import UserDropdown from './UserDropdown';
import Link from 'next/link';

export default async function Auth() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) return (
    <Link
      className="transition-all z-50 duration-200 hover:shadow-hover active:shadow-active flex items-center justify-center text-md font-semibold text-white px-4 py-2 rounded-xl bg-black"
      href="/signin"
    >
      Sign in
    </Link>
  )

  return (

    <UserDropdown user={session.user} />

  );
}
