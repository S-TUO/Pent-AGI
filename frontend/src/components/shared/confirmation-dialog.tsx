import type { ReactElement } from 'react';

import { Trash2 } from 'lucide-react';
import { cloneElement, isValidElement, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

type ConfirmationDialogIconProps = ReactElement<React.SVGProps<SVGSVGElement>>;

interface ConfirmationDialogProps {
    cancelIcon?: ConfirmationDialogIconProps;
    cancelText?: string;
    cancelVariant?: 'default' | 'destructive' | 'ghost' | 'outline' | 'secondary';
    confirmIcon?: ConfirmationDialogIconProps;
    confirmText?: string;
    confirmVariant?: 'default' | 'destructive' | 'ghost' | 'outline' | 'secondary';
    description?: string;
    /** May be sync or async. If async, the dialog keeps itself open and shows a spinner until the promise settles. */
    handleConfirm: () => Promise<void> | void;
    handleOpenChange: (isOpen: boolean) => void;
    isOpen: boolean;
    itemName?: string;
    itemType?: string;
    title?: string;
}

function ConfirmationDialog({
    cancelIcon,
    cancelText,
    cancelVariant = 'outline',
    confirmIcon = <Trash2 />,
    confirmText,
    confirmVariant = 'destructive',
    description,
    handleConfirm,
    handleOpenChange,
    isOpen,
    itemName,
    itemType,
    title,
}: ConfirmationDialogProps) {
    const { t } = useTranslation();
    const [isProcessing, setIsProcessing] = useState(false);
    const defaultConfirmText = t('common.confirm');
    const resolvedConfirmText = confirmText ?? defaultConfirmText;

    // The default confirm text counts as "no custom verb": a bare Confirm gets the generic
    // "Confirm Action" title instead of "Confirm <itemType>".
    const verb = resolvedConfirmText.trim();
    const hasCustomVerb = verb !== '' && verb !== defaultConfirmText;
    const customVerbTitle =
        itemType === undefined
            ? t('shared.confirmationDialog.titleWithoutType', { verb })
            : t('shared.confirmationDialog.title', { itemType, verb });
    const resolvedTitle = title ?? (hasCustomVerb ? customVerbTitle : t('shared.confirmationDialog.defaultTitle'));

    const defaultDescription = description || (
        <Trans
            components={{ strong: <strong className="text-foreground font-semibold" /> }}
            i18nKey={
                itemType === undefined
                    ? 'shared.confirmationDialog.descriptionWithoutType'
                    : 'shared.confirmationDialog.description'
            }
            values={{
                itemName: itemName ?? t('shared.confirmationDialog.defaultItemName'),
                itemType,
                verb: verb.toLowerCase() || t('shared.confirmationDialog.performThisActionOn'),
            }}
        />
    );

    const processIcon = (icon?: ConfirmationDialogIconProps): ConfirmationDialogIconProps | null => {
        if (!icon) {
            return null;
        }

        if (isValidElement(icon)) {
            const { className = '', ...restProps } = icon.props;

            return cloneElement(icon, {
                ...restProps,
                className: cn('size-4', className),
            });
        }

        return icon;
    };

    const handleConfirmClick = async () => {
        if (isProcessing) {
            return;
        }

        setIsProcessing(true);

        try {
            await handleConfirm();
            handleOpenChange(false);
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <Dialog
            onOpenChange={(nextOpen) => {
                if (isProcessing) {
                    return;
                }

                handleOpenChange(nextOpen);
            }}
            open={isOpen}
        >
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{resolvedTitle}</DialogTitle>
                    <DialogDescription>{defaultDescription}</DialogDescription>
                </DialogHeader>

                <DialogFooter>
                    <Button
                        disabled={isProcessing}
                        onClick={() => handleOpenChange(false)}
                        variant={cancelVariant}
                    >
                        {processIcon(cancelIcon)}
                        {cancelText ?? t('common.cancel')}
                    </Button>
                    <Button
                        disabled={isProcessing}
                        onClick={() => {
                            void handleConfirmClick();
                        }}
                        variant={confirmVariant}
                    >
                        {isProcessing ? <Spinner variant="circle" /> : processIcon(confirmIcon)}
                        {resolvedConfirmText}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

export default ConfirmationDialog;
