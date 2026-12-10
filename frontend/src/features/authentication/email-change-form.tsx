import type { TFunction } from 'i18next';

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import * as z from 'zod';

import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { FormSubmitButton } from '@/components/ui/form-submit-button';
import { Input } from '@/components/ui/input';
import { InputPassword } from '@/components/ui/input-password';
import { useAppForm } from '@/hooks/use-app-form';
import { api, resolveApiErrorMessage } from '@/lib/axios';
import { useUser } from '@/providers/user-provider';

const createEmailChangeFormSchema = (t: TFunction) =>
    z.object({
        currentPassword: z.string().min(1, { message: t('auth.currentPasswordRequired') }),
        newEmail: z
            .string()
            .trim()
            .toLowerCase()
            .min(1, { message: t('auth.emailChange.emailRequired') })
            .email({ message: t('auth.emailChange.emailInvalid') })
            .max(50, { message: t('auth.emailChange.emailTooLong') }),
    });

const createErrorByCode = (t: TFunction): Record<string, string> => ({
    'Users.ChangeEmailCurrentUser.EmailAlreadyExists': t('auth.emailChange.emailAlreadyExists'),
    'Users.ChangeEmailCurrentUser.InvalidCurrentPassword': t('auth.currentPasswordIncorrect'),
    'Users.ChangeEmailCurrentUser.InvalidEmail': t('auth.emailChange.invalidNewEmail'),
    'Users.NotFound': t('auth.userNotFound'),
});

interface EmailChangeFormProps {
    onCancel?: () => void;
    onSuccess?: () => void;
}

type EmailChangeFormValues = z.infer<ReturnType<typeof createEmailChangeFormSchema>>;

export function EmailChangeForm({ onCancel, onSuccess }: EmailChangeFormProps) {
    const { t } = useTranslation();
    const emailChangeFormSchema = useMemo(() => createEmailChangeFormSchema(t), [t]);
    const [error, setError] = useState<null | string>(null);
    const { patchUser, refreshAuthInfo } = useUser();

    const form = useAppForm<EmailChangeFormValues>({
        defaultValues: {
            currentPassword: '',
            newEmail: '',
        },
        schema: emailChangeFormSchema,
    });

    const handleSubmit = async (values: EmailChangeFormValues) => {
        setError(null);

        try {
            await api.put('/user/email', {
                current_password: values.currentPassword,
                mail: values.newEmail,
            });

            form.reset();
            toast.success(t('auth.emailChange.success'));

            patchUser({ mail: values.newEmail });
            await refreshAuthInfo();

            onSuccess?.();
        } catch (err: unknown) {
            setError(resolveApiErrorMessage(err, createErrorByCode(t), t('auth.emailChange.failed')));
        }
    };

    return (
        <Form {...form}>
            {/* noValidate: the type="email" field would otherwise fire the browser's native (locale-styled)
                validation popup on submit, pre-empting our zod message. Validation runs through zod instead. */}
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
                    name="newEmail"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>{t('auth.emailChange.newEmail')}</FormLabel>
                            <FormControl>
                                <Input
                                    {...field}
                                    placeholder={t('auth.emailChange.enterNewEmail')}
                                    type="email"
                                />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                {error && <div className="text-destructive text-sm">{error}</div>}

                <div className="flex justify-end gap-2 pt-2">
                    {onCancel && (
                        <Button
                            onClick={onCancel}
                            size="sm"
                            type="button"
                            variant="outline"
                        >
                            {t('common.cancel')}
                        </Button>
                    )}
                    <FormSubmitButton size="sm">
                        <span>{t('auth.emailChange.submit')}</span>
                    </FormSubmitButton>
                </div>
            </form>
        </Form>
    );
}
