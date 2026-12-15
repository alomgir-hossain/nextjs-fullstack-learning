import Image from "next/image";
import Link from "next/link";

export default function Home() {
  return (

    <div className="h-screen flex flex-col items-center px-10 py-10">
      <p className="text-4xl ">
        Next.js Mastery
      </p>
      <div className="flex flex-col mt-10">
        <Link href={"/module-01"} className="text-blue-400 underline">Module 01</Link>
        <Link href={"/module-02"} className="text-blue-400 underline">Module 02</Link>
      </div>
    </div>
  );
}
