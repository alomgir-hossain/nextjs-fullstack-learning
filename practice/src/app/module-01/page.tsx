import Link from "next/link";

export default function Module01Page() {
    return (
        <div>
            <h1 className="text-3xl font-bold">Module 01: Hello, Next.js</h1>
            <Link href={"/module-01/about"} className="text-blue-600 underline">Go to about</Link>
        </div>
    )
}