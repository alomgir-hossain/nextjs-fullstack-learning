import Link from 'next/link'
import React from 'react'

const Me = () => {
    return (
        <div>
            <h1 className='text-2xl'>I am Alomgir Hossain</h1>
            <p>Full-Stack AI Engineer | Building AI-Powered Web & Mobile Applications</p>
            <div className='flex flex-col mt-5'>
                <Link href={"/module-01"} className='text-blue-400 underline'>Module 01</Link>
                <Link href={"/module-01/about"} className='text-blue-400 underline'>Go to about</Link>
                <Link href={"/module-01/skills"} className='text-blue-400 underline'>Go to skills</Link>
            </div>
        </div>
    )
}

export default Me