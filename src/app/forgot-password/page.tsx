"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { ArrowLeft, MailCheck } from "lucide-react";

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Invalid email address")
    .toLowerCase()
    .trim(),
});

type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Forgot Password | StudyTraka";
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
    mode: "onBlur",
  });

  const onSubmit = async (data: ForgotPasswordForm) => {
    const supabase = createClient();

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(data.email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });

      if (error) {
        toast.error("Could not send reset link", {
          description: error.message,
        });
        return;
      }

      setSentTo(data.email);
      toast.success("Password reset link sent!", {
        description: "Check your inbox and spam folder.",
      });
    } catch {
      toast.error("Something went wrong", {
        description: "Please try again in a moment.",
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#fafafa] relative overflow-hidden">
      <div className="relative z-10">
        <motion.header
          className="px-8 py-6"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <Link href="/" className="inline-flex items-center gap-2">
            <motion.div
              className="w-10 h-10 bg-linear-to-t from-[#3946F0] to-[#737BEF] rounded-full flex items-center justify-center shadow-lg"
              whileHover={{ scale: 1.1, rotate: 5 }}
              transition={{ type: "spring", stiffness: 400 }}
            >
              <span className="text-white text-[17px] font-medium">S</span>
            </motion.div>
            <h1 className="text-[17px]">
              <span className="text-[#000000] font-bold">Study</span>
              <span className="text-[#000000] font-medium">Traka</span>
            </h1>
          </Link>
        </motion.header>
      </div>

      <div className="min-h-[calc(100vh-88px)] flex flex-col md:flex-row items-center justify-center bg-[#fafafa] px-4">
        <motion.div
          className="relative w-full hidden md:flex flex-col justify-center max-w-2xl"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.2 }}
        >
          <Image
            src="/images/Training-Materials-1 1.png"
            alt="Reset password illustration"
            width={720}
            height={720}
            className="drop-shadow-lg"
            priority
          />
        </motion.div>

        <div className="max-w-md w-full space-y-8 p-8">
          {sentTo ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-4 shadow-sm">
              <div className="w-12 h-12 rounded-full bg-indigo-50 text-[#3946F0] flex items-center justify-center mx-auto">
                <MailCheck className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-medium text-gray-900">
                Check your email
              </h2>
              <p className="text-sm text-gray-600 leading-relaxed">
                If an account exists for{" "}
                <span className="font-medium text-gray-900">{sentTo}</span>, we
                sent a password reset link. Click the link in that email to set
                a new password.
              </p>
              <div className="pt-2 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => setSentTo(null)}
                  className="w-full py-2.5 px-4 border border-gray-300 text-gray-700 font-medium rounded-[0.8rem] hover:bg-gray-50 transition-colors text-sm cursor-pointer"
                >
                  Try another email
                </button>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-1.5 text-sm font-medium text-[#3946F0] hover:text-blue-700"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to login
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="text-center">
                <h1 className="text-3xl font-medium text-gray-900">
                  Forgot password?
                </h1>
                <p className="mt-2 text-gray-600 text-sm">
                  Enter your email and we&apos;ll send you a reset link.
                </p>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <div className="relative">
                  <input
                    id="email"
                    type="email"
                    placeholder=" "
                    autoComplete="email"
                    {...register("email")}
                    className={`peer mt-1 block w-full text-[#000000] text-[0.7rem] px-3 py-[0.8rem] pt-5 border rounded-md shadow-sm focus:outline-none focus:ring-[#3946F0] focus:border-[#3946F0] transition-colors ${
                      errors.email ? "border-red-500" : "border-gray-300"
                    }`}
                  />
                  <label
                    htmlFor="email"
                    className="absolute left-3 top-1 text-gray-500 text-xs transition-all duration-200 peer-placeholder-shown:text-sm peer-placeholder-shown:top-3.5 peer-focus:top-1 peer-focus:text-xs peer-focus:text-[#3946F0]"
                  >
                    Email
                  </label>
                  {errors.email && (
                    <motion.p
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-1 text-sm text-red-600"
                    >
                      {errors.email.message}
                    </motion.p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-4 bg-[#3946F0] text-white font-medium rounded-[0.8rem] hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-[#3946F0] focus:ring-offset-2 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed transition-all duration-200"
                >
                  {isSubmitting ? "Sending link..." : "Send reset link"}
                </button>
              </form>

              <p className="text-center text-sm text-gray-600">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 font-medium text-[#3946F0] hover:text-blue-500 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to login
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
