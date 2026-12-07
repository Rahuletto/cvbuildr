'use client'
import React from 'react'
import { AiFillBuild } from 'react-icons/ai';
import { BiAnalyse, BiBlock } from 'react-icons/bi';
import { CgFormatLeft } from 'react-icons/cg';
import { SiGooglegemini } from 'react-icons/si';
import Pricing from './pricing/Pricing';
import { useRouter } from 'next/navigation';

export default function Payment() {
    const router = useRouter();

  return (
    <section className='my-32 flex items-center justify-center flex-col gap-12'>
    <h1 className='font-bold text-4xl'>Pricing</h1>
    <p className='font-medium text-center px-4'>Every feature is free for everyone — no plans, nothing locked.</p>
    <div className="flex flex-row flex-wrap w-full items-center justify-center">

    <Pricing
      tier="All features"
      price="0"
      currency="$"
      onClick={() => {
        router.push("/edit")
    }}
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
  </section>
  )
}
