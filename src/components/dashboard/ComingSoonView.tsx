import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";

interface ComingSoonViewProps {
  title: string;
  description: string;
}

export function ComingSoonView({ title, description }: ComingSoonViewProps) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-[#3946F0] flex items-center justify-center mx-auto">
          <Sparkles className="w-6 h-6" />
        </div>
        <span className="inline-block px-2.5 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider bg-amber-50 text-amber-600 border border-amber-200 rounded-full">
          Coming Soon
        </span>
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        <p className="text-sm text-gray-500 leading-relaxed">{description}</p>
        <div className="pt-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#3946F0] text-white text-sm font-medium rounded-xl hover:bg-[#2a38c8] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
