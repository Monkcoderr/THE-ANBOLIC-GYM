"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import useSWR, { mutate as globalMutate } from "swr";
import {
  Phone,
  MapPin,
  StickyNote,
  RefreshCw,
  Pencil,
  Trash2,
  CalendarDays,
  CheckCircle2,
  X,
} from "lucide-react";
import TopBar from "@/components/layout/TopBar";
import StatusBadge from "@/components/dashboard/StatusBadge";
import PaymentHistory from "@/components/members/PaymentHistory";
import RenewalModal from "@/components/members/RenewalModal";
import VoidBillSheet from "@/components/members/VoidBillSheet";
import WhatsAppButton from "@/components/whatsapp/WhatsAppButton";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { ErrorState, CardSkeleton } from "@/components/ui/States";
import { fetcher } from "@/lib/fetcher";
import { reminderForMember } from "@/lib/whatsapp";
import { formatDisplayDate } from "@/lib/dateUtils";
import { buildTelLink, formatIndiaPhone } from "@/lib/utils";
import { useGym } from "@/components/layout/GymContext";

export default function MemberDetailPage({ params }) {
  const router = useRouter();
  const { gymName } = useGym();
  const { data, error, isLoading, mutate } = useSWR(
    `/api/members/${params.id}`,
    fetcher,
    { revalidateOnFocus: false }
  );
  const [renewing, setRenewing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [voidingBill, setVoidingBill] = useState(null);
  const [voidResult, setVoidResult] = useState(null);

  /**
   * A void changes the member's expiry and removes money from revenue, so every
   * cached list and the analytics summary have to be refreshed — not just this
   * page.
   */
  async function handleVoided(result) {
    setVoidingBill(null);
    setVoidResult(result);
    await mutate();
    globalMutate(
      (key) =>
        typeof key === "string" &&
        (key.startsWith("/api/members") || key.startsWith("/api/analytics")),
      undefined,
      { revalidate: true }
    );
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/members/${params.id}`, { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.success) {
        router.replace("/members");
        return;
      }
    } catch {
      /* fallthrough */
    }
    setDeleting(false);
    setConfirmDelete(false);
  }

  const member = data?.member;
  const payments = data?.payments || [];

  return (
    <>
      <TopBar title="Member" showBack />
      <div className="space-y-6 px-4 py-4">
        {isLoading ? (
          <CardSkeleton count={1} />
        ) : error ? (
          <ErrorState
            message={error.status === 404 ? "Member not found." : undefined}
            onRetry={() => mutate()}
          />
        ) : (
          <>
            {/* Profile header */}
            <section className="rounded-lg bg-canvas p-5 card-ring-float">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-2xl font-semibold tracking-[-0.96px] text-ink">
                    {member.name}
                  </h2>
                  {member.customMemberId && (
                    <span className="mt-1 inline-flex items-center rounded-md bg-link-bg-soft px-2 py-0.5 font-mono text-sm font-semibold text-link-deep">
                      #{member.customMemberId}
                    </span>
                  )}
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-body">
                    <Phone className="h-4 w-4 text-mute" aria-hidden="true" />
                    {formatIndiaPhone(member.phone)}
                  </p>
                </div>
                <StatusBadge status={member.status} mia={member.miaFlagged} />
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-4">
                <div>
                  <dt className="flex items-center gap-1 font-mono text-xs uppercase text-mute">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                    Expires
                  </dt>
                  <dd className="mt-0.5 text-sm font-medium text-ink">
                    {formatDisplayDate(member.planEndDate)}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-xs uppercase text-mute">Joined</dt>
                  <dd className="mt-0.5 text-sm font-medium text-ink">
                    {formatDisplayDate(member.joinDate)}
                  </dd>
                </div>
                {member.address && (
                  <div className="col-span-2">
                    <dt className="flex items-center gap-1 font-mono text-xs uppercase text-mute">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      Address
                    </dt>
                    <dd className="mt-0.5 text-sm text-body">{member.address}</dd>
                  </div>
                )}
                {member.notes && (
                  <div className="col-span-2">
                    <dt className="flex items-center gap-1 font-mono text-xs uppercase text-mute">
                      <StickyNote className="h-3.5 w-3.5" aria-hidden="true" />
                      Notes
                    </dt>
                    <dd className="mt-0.5 text-sm text-body">{member.notes}</dd>
                  </div>
                )}
              </dl>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setRenewing(true)}
                  className="btn-gradient inline-flex h-10 items-center gap-1.5 rounded-pill px-4 text-sm font-medium transition active:scale-[0.98]"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Renew
                </button>
                <WhatsAppButton
                  phone={member.phone}
                  message={reminderForMember(member, gymName)}
                  label="Remind"
                  variant="outline"
                  className="h-10"
                />
                <a
                  href={buildTelLink(member.phone)}
                  aria-label={`Call ${member.name}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-pill border border-hairline bg-canvas px-4 text-sm font-medium text-ink transition hover:bg-canvas-soft-2 active:scale-[0.98]"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  Call
                </a>
                <Link
                  href={`/members/${member._id}/edit`}
                  className="btn-gradient inline-flex h-10 items-center gap-1.5 rounded-pill px-4 text-sm font-medium transition active:scale-[0.98]"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  aria-label="Delete member"
                  className="inline-flex h-10 items-center gap-1.5 rounded-pill border border-hairline bg-canvas px-4 text-sm font-medium text-error transition active:scale-[0.98]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </section>

            {/* Payment history */}
            <section>
              <h3 className="mb-3 font-mono text-xs uppercase tracking-wide text-mute">
                Payment history
              </h3>

              {/* Post-void confirmation, with the obvious next step. */}
              {voidResult && (
                <div className="mb-3 flex items-start gap-3 rounded-md bg-cyan/15 px-4 py-3">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-cyan-deep"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-cyan-deep">
                      Bill voided.
                      {voidResult.revertedMembership && voidResult.revertedTo
                        ? ` Membership restored to expire ${formatDisplayDate(
                            voidResult.revertedTo.planEndDate
                          )}.`
                        : " The membership was left unchanged."}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setVoidResult(null);
                        setRenewing(true);
                      }}
                      className="btn-gradient mt-3 inline-flex h-9 items-center gap-1.5 rounded-pill px-4 text-sm font-medium transition active:scale-[0.98]"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      Renew again
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVoidResult(null)}
                    aria-label="Dismiss"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-cyan-deep transition hover:bg-canvas-soft-2"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              <PaymentHistory
                payments={payments}
                onVoid={setVoidingBill}
                onRenewAgain={() => {
                  setVoidResult(null);
                  setRenewing(true);
                }}
              />
            </section>
          </>
        )}
      </div>

      {renewing && member && (
        <RenewalModal
          member={member}
          gymName={gymName}
          onClose={() => setRenewing(false)}
          onSuccess={async () => {
            await mutate();
            globalMutate(
              (key) =>
                typeof key === "string" &&
                (key.startsWith("/api/members") ||
                  key.startsWith("/api/analytics")),
              undefined,
              { revalidate: true }
            );
          }}
        />
      )}

      <VoidBillSheet
        open={!!voidingBill}
        payment={voidingBill}
        memberId={params.id}
        memberName={member?.name || "this member"}
        onClose={() => setVoidingBill(null)}
        onVoided={handleVoided}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete member?"
        message={`This removes ${member?.name || "this member"} from your lists. Payment history is preserved, and you can restore them anytime from Members → Recently deleted.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
