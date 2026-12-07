"use client";
import { useSession } from "@/lib/auth-client";
import React from "react";
import Pricing from "./Pricing";
import { SiGooglegemini } from "react-icons/si";
import UserDropdown from "../components/UserDropdown";
import { AiFillBuild } from "react-icons/ai";
import { BiAnalyse, BiBlock } from "react-icons/bi";
import { CgFormatLeft } from "react-icons/cg";
import { useRouter } from "next/navigation";

function Payment() {
  const { data: session } = useSession();
  const router = useRouter();

  return (
    <main className="min-h-[screen] w-screen">
      <header className="md:py-6 py-3 px-7 md:px-14 flex justify-between items-center">
        <h1 className="font-semibold text-xl animate-fadeIn">cvbuildr</h1>
        <UserDropdown user={session?.user} />
      </header>
      <section className="flex p-12 items-center overflow-auto justify-center flex-col">
        <h1 className="text-4xl font-semibold">Pricing</h1>
        <p className="mt-4 font-medium text-center">
          Every feature is free for everyone — no plans, nothing locked.
        </p>
        <div className="flex flex-col items-center justify-center gap-6 w-full mt-12">
          <div className="flex flex-row flex-wrap w-full items-center justify-center">
            <Pricing
              tier="All features"
              price="0"
              currency="$"
              onClick={() => router.push("/edit")}
              Features={() => (
                <div className="flex flex-col gap-2 items-start justify-start w-full h-full">
                  <div className="flex gap-3 font-medium text-base items-center">
                    <AiFillBuild className="text-xl" /> Build your resume
                  </div>
                  <div className="flex gap-3 font-medium text-base items-center">
                    <CgFormatLeft className="text-xl" /> Rewrites your summary
                  </div>
                  <div className="flex gap-3 font-medium text-base items-center">
                    <SiGooglegemini className="text-xl" /> AI Suggestions
                  </div>
                  <div className="flex gap-3 font-medium text-base items-center">
                    <BiAnalyse className="text-xl" /> Analyse and get scores
                  </div>
                  <div className="flex gap-3 font-medium text-base items-center">
                    <BiBlock className="text-xl" /> No watermark
                  </div>
                </div>
              )}
              button="Start building"
            />
          </div>
        </div>
      </section>
    </main>
  );
}

export default Payment;
