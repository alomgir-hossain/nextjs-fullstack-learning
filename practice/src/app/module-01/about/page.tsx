import Link from "next/link"

const AboutPage = () => {
    return (
        <div>
            <p>About page</p>
            <div className='flex flex-col mt-5'>
                <Link href={"/module-01"} className='text-blue-400 underline'>Module 01</Link>
                <Link href={"/module-01/me"} className='text-blue-400 underline'>Go to me</Link>
                <Link href={"/module-01/skills"} className='text-blue-400 underline'>Go to skills</Link>
            </div>
        </div>

    )
}

export default AboutPage