"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { mutate } from "swr";
import { CheckCircle2 } from "lucide-react";
import TopBar from "@/components/layout/TopBar";
import MemberForm from "@/components/members/MemberForm";
import LoadingSpinner from "@/components/layout/LoadingSpinner";
import BottomSheet from "@/components/ui/BottomSheet";
import WhatsAppButton from "@/components/whatsapp/WhatsAppButton";
import { useGym } from "@/components/layout/GymContext";
import { welcomeMessage } from "@/lib/whatsapp";
import { formatDisplayDate } from "@/lib/dateUtils";

function NewMemberInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { gymName } = useGym();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);

  const initialData = {
    name: searchParams.get("name") || "",
    phone: searchParams.get("phone") || "",
  };
  const leadId = searchParams.get("leadId");

  async function handleSubmit(formData) {
    setIsSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Could not create member.");
        setIsSubmitting(false);
        return;
      }
      // Mark the originating lead as converted, if any.
      if (leadId) {
        try {
          await fetch(`/api/leads/${leadId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              convertedToMember: true,
              convertedMemberId: json.data._id,
            }),
          });
        } catch {
          /* non-fatal */
        }
      }
      // Refresh cached members lists so the new member shows up instantly.
      mutate(
        (key) => typeof key === "string" && key.startsWith("/api/members"),
        undefined,
        { revalidate: true }
      );
      // Show the welcome step with the generated ID before leaving the page.
      setCreated(json.data);
    } catch {
      setError("Network error. Please try again.");
      setIsSubmitting(false);
    }
  }

  function goToProfile() {
    if (created) router.replace(`/members/${created._id}`);
  }

  return (
    <>
      <TopBar title="New member" showBack />
      <div className="px-4 py-4">
        {error && (
          <p className="mb-4 rounded-md bg-error-soft px-4 py-3 text-sm text-error-deep" role="alert">
            {error}
          </p>
        )}
        <MemberForm
          initialData={initialData}
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          submitLabel="Create member"
          autoGenerateId
        />
      </div>

      <BottomSheet open={!!created} onClose={goToProfile} title="Member added">
        {created && (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-md bg-canvas-soft-2 px-4 py-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-cyan-deep"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="truncate text-base font-medium text-ink">
                  {created.name}
                </p>
                {created.customMemberId && (
                  <p className="mt-1 font-mono text-sm font-semibold text-link-deep">
                    Member ID #{created.customMemberId}
                  </p>
                )}
                <p className="mt-1 text-sm text-body">
                  Valid until {formatDisplayDate(created.planEndDate)}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <WhatsAppButton
                phone={created.phone}
                message={welcomeMessage(created, gymName)}
                label="Send welcome on WhatsApp"
                variant="solid"
                className="h-12 w-full text-base"
              />
              <button
                type="button"
                onClick={goToProfile}
                className="inline-flex h-12 w-full items-center justify-center rounded-pill border border-hairline bg-canvas text-base font-medium text-ink transition hover:bg-canvas-soft-2 active:scale-[0.98]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </BottomSheet>
    </>
  );
}

export default function NewMemberPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <NewMemberInner />
    </Suspense>
  );
}
