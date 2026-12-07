import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { getErrorMessage } from '@/lib/api';
import Dialog from '@/components/common/Dialog';
import TextField from '@/components/common/TextField';
import AppButton from '@/components/common/AppButton';
import { addStaffSchema, renameSchema, resetPasswordSchema } from './schemas';
import { createStaff, renameStaff, resetStaffPassword } from './teamApi';

function FormShell({ title, description, onClose, onSubmit, submitLabel, children, formState: { isSubmitting }, formError }) {
  return (
    <Dialog title={title} description={description} onClose={onClose} dismissible={!isSubmitting}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError && (
          <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}
        {children}
        <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
          <AppButton variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </AppButton>
          <AppButton type="submit" loading={isSubmitting}>
            {submitLabel}
          </AppButton>
        </div>
      </form>
    </Dialog>
  );
}

// Runs the request, puts server field errors on the right inputs, else shows one message.
function useSubmit(form, action) {
  const [formError, setFormError] = useState('');
  const submit = form.handleSubmit(async (values) => {
    setFormError('');
    try {
      await action(values);
    } catch (error) {
      const details = error.response?.data?.details;
      let placed = false;
      if (Array.isArray(details)) {
        for (const item of details) {
          if (item.field) {
            form.setError(item.field, { type: 'server', message: item.message });
            placed = true;
          }
        }
      }
      if (!placed) setFormError(getErrorMessage(error));
    }
  });
  return { submit, formError };
}

export function AddStaffDialog({ onClose, onSaved }) {
  const form = useForm({ resolver: zodResolver(addStaffSchema), defaultValues: { name: '', email: '', password: '' } });
  const { submit, formError } = useSubmit(form, async (values) => onSaved(await createStaff(values)));
  const { errors } = form.formState;
  return (
    <FormShell
      title="Add staff member"
      description="Staff can sell and manage customers and stock, but cannot see profit, purchasing, team or settings."
      onClose={onClose}
      onSubmit={submit}
      submitLabel="Add staff member"
      formState={form.formState}
      formError={formError}
    >
      <TextField label="Name" autoComplete="off" data-autofocus error={errors.name?.message} {...form.register('name')} />
      <TextField label="Email" type="email" autoComplete="off" hint="They log in with this email." error={errors.email?.message} {...form.register('email')} />
      <TextField
        label="Password"
        type="text"
        autoComplete="off"
        hint="At least 8 characters with a letter and a number. Tell them in person; they can use it to log in."
        error={errors.password?.message}
        {...form.register('password')}
      />
    </FormShell>
  );
}

export function RenameStaffDialog({ member, onClose, onSaved }) {
  const form = useForm({ resolver: zodResolver(renameSchema), defaultValues: { name: member.name } });
  const { submit, formError } = useSubmit(form, async (values) => onSaved(await renameStaff(member.id, values)));
  return (
    <FormShell title="Rename staff member" onClose={onClose} onSubmit={submit} submitLabel="Save name" formState={form.formState} formError={formError}>
      <TextField label="Name" autoComplete="off" data-autofocus error={form.formState.errors.name?.message} {...form.register('name')} />
    </FormShell>
  );
}

export function ResetPasswordDialog({ member, onClose, onSaved }) {
  const form = useForm({ resolver: zodResolver(resetPasswordSchema), defaultValues: { password: '' } });
  const { submit, formError } = useSubmit(form, async (values) => {
    await resetStaffPassword(member.id, values);
    onSaved(member);
  });
  return (
    <FormShell
      title={`New password for ${member.name}`}
      description="They will be signed out everywhere and must log in with the new password."
      onClose={onClose}
      onSubmit={submit}
      submitLabel="Change password"
      formState={form.formState}
      formError={formError}
    >
      <TextField
        label="New password"
        type="text"
        autoComplete="off"
        data-autofocus
        hint="At least 8 characters with a letter and a number."
        error={form.formState.errors.password?.message}
        {...form.register('password')}
      />
    </FormShell>
  );
}
