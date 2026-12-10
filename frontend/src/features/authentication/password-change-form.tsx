import type { TFunction } from 'i18next';

import { type ComponentProps, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import * as z from 'zod';

import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { FormSubmitButton } from '@/components/ui/form-submit-button';
import { InputPassword } from '@/components/ui/input-password';
import { useAppForm } from '@/hooks/use-app-form';
import { api, resolveApiErrorMessage } from '@/lib/axios';
import { cn } from '@/lib/utils';

const createPasswordChangeFormSchema = (t: TFunction) =>
    z
        .object({
            confirmPassword: z.string().min(1, { message: t('auth.passwordChange.confirmRequired') }),
            currentPassword: z.string().min(1, { message: t('auth.currentPasswordRequired') }),
            newPassword: z
                .string()
                .min(8, { message: t('auth.passwordChange.tooShort') })
                // bcrypt, which hashes it server-side, refuses anything longer than 72 bytes.
                .refine((password) => new TextEncoder().encode(password).length <= 72, {
                    message: t('auth.passwordChange.tooLong'),
                })
                .refine(
                    (password) => {
                        const length = [...password].length;

                        if (length > 15) {
                            return true;
                        }

                        return (
                            length >= 8 &&
                            /[0-9]/.test(password) &&
                            /[a-z]/.test(password) &&
                            /[A-Z]/.test(password) &&
                            /[!@#$&*]/.test(password)
                        );
                    },
                    {
                        message: t('auth.passwordChange.policy'),
                    },
                ),
        })
        .refine((data) => data.newPassword === data.confirmPassword, {
            message: t('auth.passwordChange.mismatch'),
            path: ['confirmPassword'],
        })
        .refine((data) => data.currentPassword !== data.newPassword, {
            message: t('auth.passwordChange.mustDiffer'),
            path: ['newPassword'],
        });

const createErrorByCode = (t: TFunction): Record<string, string> => ({
    'Users.ChangePasswordCurrentUser.InvalidCurrentPassword': t('auth.currentPasswordIncorrect'),
    'Users.ChangePasswordCurrentUser.InvalidNewPassword': t('auth.passwordChange.invalidNewPassword'),
    'Users.ChangePasswordCurrentUser.InvalidPassword': t('auth.passwordChange.invalidPassword'),
    'Users.NotFound': t('auth.userNotFound'),
});

interface PasswordChangeFormProps {
    buttonSize?: ComponentProps<typeof Button>['size'];
    layout?: 'horizontal' | 'vertical';
    onCancel?: () => void;
    onSkip?: () => void;
    onSuccess?: () => void;
}

type PasswordChangeFormValues = z.infer<ReturnType<typeof createPasswordChangeFormSchema>>;

export function PasswordChangeForm({
    buttonSize = 'default',
    layout = 'horizontal',
    onCancel,
    onSkip,
    onSuccess,
}: PasswordChangeFormProps) {
    const { t } = useTranslation();
    const passwordChangeFormSchema = useMemo(() => createPasswordChangeFormSchema(t), [t]);
    const [error, setError] = useState<null | string>(null);

    const form = useAppForm<PasswordChangeFormValues>({
        defaultValues: {
            confirmPassword: '',
            currentPassword: '',
            newPassword: '',
        },
        schema: passwordChangeFormSchema,
    });

    const handleSubmit = async (values: PasswordChangeFormValues) => {
        setError(null);

        try {
            await api.put('/user/password', {
                confirm_password: values.confirmPassword,
                current_password: values.currentPassword,
                password: values.newPassword,
            });

            form.reset();
            toast.success(t('auth.passwordChange.success'));

            onSuccess?.();
        } catch (err: unknown) {
            setError(resolveApiErrorMessage(err, createErrorByCode(t), t('auth.passwordChange.failed')));
        }
    };

    const isVertical = layout === 'vertical';

    const skipButton = onSkip && (
        <Button
            className={cn('text-muted-foreground', isVertical && 'w-full')}
            onClick={onSkip}
            size={buttonSize}
            type="button"
            variant="ghost"
        >
            {t('auth.passwordChange.skip')}
        </Button>
    );
    const cancelButton = onCancel && (
        <Button
            className={cn(isVertical && 'w-full')}
            onClick={onCancel}
            size={buttonSize}
            type="button"
            variant="outline"
        >
            {t('common.cancel')}
        </Button>
    );
    const submitButton = (
        <FormSubmitButton
            className={cn(isVertical && 'w-full')}
            size={buttonSize}
        >
            <span>{t('auth.updatePassword')}</span>
        </FormSubmitButton>
    );

    return (
        <Form {...form}>
            <form
                className="flex flex-col gap-4"
                noValidate
                onSubmit={form.handleSubmit(handleSubmit)}
            >
                <FormField
                    control={form.control}
                    name="currentPassword"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t('auth.currentPassword')}</FormLabel>
                            <FormControl>
                                <InputPassword
                                    {...field}
                                    placeholder={t('auth.enterCurrentPassword')}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField
                    control={form.control}
                    name="newPassword"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t('auth.passwordChange.newPassword')}</FormLabel>
                            <FormControl>
                                <InputPassword
                                    {...field}
                                    placeholder={t('auth.passwordChange.enterNewPassword')}
                                />
                            </FormControl>
                            <FormDescription className="text-xs">{t('auth.passwordChange.hint')}</FormDescription>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField
                    control={form.control}
                    name="confirmPassword"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t('auth.passwordChange.confirmNewPassword')}</FormLabel>
                            <FormControl>
                                <InputPassword
                                    {...field}
                                    placeholder={t('auth.passwordChange.confirmPlaceholder')}
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                {error && <div className="text-destructive text-sm">{error}</div>}

                {isVertical ? (
                    <div className="flex flex-col gap-2 pt-2">
                        {submitButton}
                        {cancelButton}
                        {skipButton}
                    </div>
                ) : (
                    <div className="flex justify-end gap-2 pt-2">
                        {skipButton}
                        {cancelButton}
                        {submitButton}
                    </div>
                )}
            </form>
        </Form>
    );
}
