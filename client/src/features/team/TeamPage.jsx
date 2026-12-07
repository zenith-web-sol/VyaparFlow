import { useState } from 'react';
import { AlertCircle, KeyRound, Pencil, ShieldCheck, UserCheck, UserPlus, UserX, Users } from 'lucide-react';
import { useApiList } from '@/hooks/useApiList';
import { getErrorMessage } from '@/lib/api';
import { cn, formatDateTime } from '@/lib/utils';
import { toast } from '@/store/toastStore';
import { useAuthStore } from '@/store/authStore';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import AppButton from '@/components/common/AppButton';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import { CardGridSkeleton } from '@/components/common/Skeletons';
import { listTeam, deactivateStaff, activateStaff } from './teamApi';
import { AddStaffDialog, RenameStaffDialog, ResetPasswordDialog } from './StaffDialogs';

const initials = (name) =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

function Badge({ icon: Icon, children, tone = 'neutral' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        tone === 'good' && 'border-success/40 bg-success/10 text-success',
        tone === 'off' && 'border-danger/40 bg-danger/10 text-danger',
        tone === 'brand' && 'border-primary/40 bg-primary/10 text-primary',
        tone === 'neutral' && 'bg-muted text-muted-foreground'
      )}
    >
      <Icon size={12} aria-hidden="true" />
      {children}
    </span>
  );
}

// One person. The actions sit in their own footer row so they are easy to tap
// and never squeeze the name.
function MemberCard({ member, isYou, onAction }) {
  const isOwner = member.role === 'owner';
  return (
    <li className={cn('flex flex-col rounded-xl border bg-card shadow-card', !member.isActive && 'bg-muted/40')}>
      <div className="flex items-start gap-4 p-5">
        <span
          aria-hidden="true"
          className={cn(
            'flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-heading text-base font-extrabold',
            member.isActive ? 'bg-brand-gradient text-primary-foreground' : 'bg-muted text-muted-foreground'
          )}
        >
          {initials(member.name)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-heading text-base font-bold">
            {member.name}
            {isYou && <span className="ms-1.5 text-sm font-medium text-muted-foreground">(you)</span>}
          </h2>
          <p className="truncate text-sm text-muted-foreground">{member.email}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {isOwner ? <Badge icon={ShieldCheck} tone="brand">Owner</Badge> : <Badge icon={Users}>Staff</Badge>}
            {member.isActive ? <Badge icon={UserCheck} tone="good">Active</Badge> : <Badge icon={UserX} tone="off">Deactivated</Badge>}
          </div>
          {member.createdAt && <p className="mt-3 text-xs text-muted-foreground">Added {formatDateTime(member.createdAt)}</p>}
        </div>
      </div>

      {isOwner ? (
        <p className="border-t px-5 py-3 text-xs text-muted-foreground">The owner account is managed from Settings.</p>
      ) : (
        <div className="flex flex-wrap gap-2 border-t px-4 py-3">
          <AppButton size="sm" variant="ghost" onClick={() => onAction('rename', member)}>
            <Pencil size={15} aria-hidden="true" /> Rename<span className="sr-only"> {member.name}</span>
          </AppButton>
          <AppButton size="sm" variant="ghost" onClick={() => onAction('password', member)}>
            <KeyRound size={15} aria-hidden="true" /> New password<span className="sr-only"> for {member.name}</span>
          </AppButton>
          <AppButton
            size="sm"
            variant={member.isActive ? 'danger' : 'success'}
            className="sm:ms-auto"
            onClick={() => onAction(member.isActive ? 'deactivate' : 'activate', member)}
          >
            {member.isActive ? <UserX size={15} aria-hidden="true" /> : <UserCheck size={15} aria-hidden="true" />}
            {member.isActive ? 'Deactivate' : 'Reactivate'}
            <span className="sr-only"> {member.name}</span>
          </AppButton>
        </div>
      )}
    </li>
  );
}

export default function TeamPage() {
  const list = useApiList(listTeam, {});
  const me = useAuthStore((state) => state.user);
  const [dialog, setDialog] = useState(null); // { kind, member? }
  const close = () => setDialog(null);
  const open = (kind, member) => setDialog({ kind, member });
  const saved = (message) => (member) => {
    close();
    toast.success(message(member));
    list.reload();
  };

  const toggleActive = async (member) => {
    try {
      await (member.isActive ? deactivateStaff(member.id) : activateStaff(member.id));
      toast.success(member.isActive ? `${member.name} was deactivated` : `${member.name} was reactivated`);
      list.reload();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
    close();
  };

  const members = list.data?.items ?? [];
  const staff = members.filter((m) => m.role !== 'owner');
  const activeStaff = staff.filter((m) => m.isActive).length;

  return (
    <>
      <PageHeader
        title="Team"
        description="Add staff accounts. Staff can sell and look after customers and stock. Profit, purchasing, analytics, team and settings stay with you."
        actions={
          <AppButton onClick={() => open('add')}>
            <UserPlus size={16} aria-hidden="true" /> Add staff member
          </AppButton>
        }
      />

      {!list.data && list.loading && <CardGridSkeleton count={3} />}
      {list.error && (
        <EmptyState icon={AlertCircle} title="Could not load your team" description={list.error} action={<AppButton onClick={list.reload}>Try again</AppButton>} />
      )}

      {list.data && !list.error && (
        <>
          <p className="mb-4 text-sm text-muted-foreground" aria-live="polite">
            {staff.length === 0 ? 'No staff yet.' : `${activeStaff} of ${staff.length} staff ${staff.length === 1 ? 'member is' : 'members are'} active.`}
          </p>
          <ul aria-label="Team members" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {members.map((member) => (
              <MemberCard key={member.id} member={member} isYou={member.id === me?.id} onAction={open} />
            ))}
          </ul>
          {staff.length === 0 && (
            <EmptyState
              as="p"
              icon={Users}
              title="Add your first staff member"
              description="Staff can make sales without seeing your profit or supplier details."
              action={<AppButton onClick={() => open('add')}><UserPlus size={16} aria-hidden="true" /> Add staff member</AppButton>}
              className="mt-6"
            />
          )}
        </>
      )}

      {dialog?.kind === 'add' && <AddStaffDialog onClose={close} onSaved={saved((m) => `${m.name} was added`)} />}
      {dialog?.kind === 'rename' && <RenameStaffDialog member={dialog.member} onClose={close} onSaved={saved((m) => `Renamed to ${m.name}`)} />}
      {dialog?.kind === 'password' && <ResetPasswordDialog member={dialog.member} onClose={close} onSaved={saved((m) => `Password changed for ${m.name}`)} />}
      {dialog?.kind === 'deactivate' && (
        <ConfirmDialog
          title={`Deactivate ${dialog.member.name}?`}
          description="They are signed out straight away and cannot log in until you reactivate them. Their past orders and history stay."
          confirmLabel="Deactivate"
          onConfirm={() => toggleActive(dialog.member)}
          onClose={close}
        />
      )}
      {dialog?.kind === 'activate' && (
        <ConfirmDialog
          title={`Reactivate ${dialog.member.name}?`}
          description="They can log in again with their current password."
          confirmLabel="Reactivate"
          onConfirm={() => toggleActive(dialog.member)}
          onClose={close}
        />
      )}
    </>
  );
}
