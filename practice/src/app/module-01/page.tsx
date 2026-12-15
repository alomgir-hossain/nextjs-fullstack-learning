import Link from "next/link";

export default function Module01Page() {
    return (
        <div>
            <h1 className="text-3xl font-bold">Module 01: Hello, Next.js</h1>
            <div className="flex flex-col">
                <Link href={"/module-01/about"} className="text-blue-600 underline">Go to about</Link>
                <Link href={"/module-01/me"} className="text-blue-600 underline">Go to me</Link>
                <Link href={"/module-01/skills"} className="text-blue-600 underline">Go to skills</Link>
            </div>
        </div>
    )
}