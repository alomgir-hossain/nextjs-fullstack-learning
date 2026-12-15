export default function Module01Layout({children, } : {children: React.ReactNode}){
    return (
        <div className="p-10 p-6">
            <p className="text-lg text-gray-500 mb-5">Module 01 Layout</p>
            {children}
        </div>
    )
}