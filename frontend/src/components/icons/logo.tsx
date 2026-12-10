import { cn } from '@/lib/utils';

interface LogoProps extends React.HTMLAttributes<HTMLImageElement> {
    className?: string;
}

// Aptitude brand mark. The asset lives in public/ and is served at the site root.
// Kept named "Logo" so every existing call site (sidebar, login, report) is unchanged.
function Logo({ className, ...props }: LogoProps) {
    return (
        <img
            src="/aptitude-mark.png"
            alt="Aptitude"
            className={cn(className)}
            {...props}
        />
    );
}

export default Logo;
