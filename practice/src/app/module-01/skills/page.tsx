import Link from "next/link"

const skills = ["React", "Node.js", "Express.js", "Nest.js", "Next.js", "React Native", "LangChain", "LangGraph"]

const Skills = () => {
    return (
        <div>
            <p>My Skills</p>
            <div className="flex gap-5 mt-5">
                {skills.map((skill) => (
                    <span key={skill} className="bg-white/20 px-4 py-1 rounded-full">{skill}</span>
                ))}
            </div>
            <div className='flex flex-col mt-5'>
                <Link href={"/module-01"} className='text-blue-400 underline'>Module 01</Link>
                <Link href={"/module-01/about"} className='text-blue-400 underline'>Go to about</Link>
                <Link href={"/module-01/me"} className='text-blue-400 underline'>Go to me</Link>
            </div>
        </div>
    )
}

export default Skills