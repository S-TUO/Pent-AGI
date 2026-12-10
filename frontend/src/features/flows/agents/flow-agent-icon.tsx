import type { LucideIcon } from 'lucide-react';

import {
    Bot,
    Brain,
    Code2,
    FileText,
    HardDrive,
    HardDriveDownload,
    HelpCircle,
    LayoutList,
    MessagesSquare,
    RefreshCw,
    Search,
    Settings,
    Sigma,
    Skull,
    Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { AgentType } from '@/graphql/types';
import { cn } from '@/lib/utils';
import { formatName } from '@/lib/utils/format';

interface FlowAgentIconProps {
    className?: string;
    tooltip?: string;
    type?: AgentType;
}

const icons: Record<AgentType, LucideIcon> = {
    [AgentType.Adviser]: HelpCircle,
    [AgentType.Assistant]: Bot,
    [AgentType.Coder]: Code2,
    [AgentType.Enricher]: HardDriveDownload,
    [AgentType.Generator]: LayoutList,
    [AgentType.Installer]: Settings,
    [AgentType.Memorist]: HardDrive,
    [AgentType.Pentester]: Skull,
    [AgentType.PrimaryAgent]: Brain,
    [AgentType.Refiner]: RefreshCw,
    [AgentType.Reflector]: MessagesSquare,
    [AgentType.Reporter]: FileText,
    [AgentType.Searcher]: Search,
    [AgentType.Summarizer]: Sigma,
    [AgentType.ToolCallFixer]: Wrench,
};
const labelKeys: Record<AgentType, string> = {
    [AgentType.Adviser]: 'flows.agentTypes.adviser',
    [AgentType.Assistant]: 'flows.agentTypes.assistant',
    [AgentType.Coder]: 'flows.agentTypes.coder',
    [AgentType.Enricher]: 'flows.agentTypes.enricher',
    [AgentType.Generator]: 'flows.agentTypes.generator',
    [AgentType.Installer]: 'flows.agentTypes.installer',
    [AgentType.Memorist]: 'flows.agentTypes.memorist',
    [AgentType.Pentester]: 'flows.agentTypes.pentester',
    [AgentType.PrimaryAgent]: 'flows.agentTypes.primaryAgent',
    [AgentType.Refiner]: 'flows.agentTypes.refiner',
    [AgentType.Reflector]: 'flows.agentTypes.reflector',
    [AgentType.Reporter]: 'flows.agentTypes.reporter',
    [AgentType.Searcher]: 'flows.agentTypes.searcher',
    [AgentType.Summarizer]: 'flows.agentTypes.summarizer',
    [AgentType.ToolCallFixer]: 'flows.agentTypes.toolCallFixer',
};
const defaultIcon = HelpCircle;

function FlowAgentIcon({ className, type, tooltip = type }: FlowAgentIconProps) {
    const { t } = useTranslation();
    const Icon = type ? icons[type] || defaultIcon : defaultIcon;
    const iconElement = <Icon className={cn('size-3 shrink-0', className)} />;

    if (!tooltip) {
        return iconElement;
    }

    return (
        <Tooltip>
            <TooltipTrigger asChild>{iconElement}</TooltipTrigger>
            <TooltipContent>
                {tooltip in labelKeys ? t(labelKeys[tooltip as AgentType]) : formatName(tooltip)}
            </TooltipContent>
        </Tooltip>
    );
}

export default FlowAgentIcon;
