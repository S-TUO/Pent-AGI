import type { LucideIcon } from 'lucide-react';

import { HardDrive, HardDriveDownload, HardDriveUpload } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { VectorStoreAction } from '@/graphql/types';
import { cn } from '@/lib/utils';
import { formatName } from '@/lib/utils/format';

interface FlowVectorStoreActionIconProps {
    action?: VectorStoreAction;
    className?: string;
    tooltip?: string;
}

const icons: Record<VectorStoreAction, LucideIcon> = {
    [VectorStoreAction.Retrieve]: HardDriveUpload,
    [VectorStoreAction.Store]: HardDriveDownload,
};
const labelKeys: Record<VectorStoreAction, string> = {
    [VectorStoreAction.Retrieve]: 'flows.vectorStores.actions.retrieve',
    [VectorStoreAction.Store]: 'flows.vectorStores.actions.store',
};
const defaultIcon = HardDrive;

function FlowVectorStoreActionIcon({ action, className, tooltip = action }: FlowVectorStoreActionIconProps) {
    const { t } = useTranslation();
    const Icon = action ? icons[action] || defaultIcon : defaultIcon;
    const iconElement = <Icon className={cn('size-3 shrink-0', tooltip && 'cursor-pointer', className)} />;

    if (!tooltip) {
        return iconElement;
    }

    return (
        <Tooltip>
            <TooltipTrigger asChild>{iconElement}</TooltipTrigger>
            <TooltipContent>
                {tooltip in labelKeys ? t(labelKeys[tooltip as VectorStoreAction]) : formatName(tooltip)}
            </TooltipContent>
        </Tooltip>
    );
}

export default FlowVectorStoreActionIcon;
