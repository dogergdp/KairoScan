import type { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg {...props} viewBox="0 0 128 128" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="128" height="128" rx="28" fill="#2563EB" />
            <rect x="24" y="24" width="32" height="32" rx="6" stroke="#FFFFFF" strokeWidth="7" />
            <rect x="35" y="35" width="10" height="10" rx="2" fill="#FFFFFF" />
            <rect x="72" y="24" width="32" height="32" rx="6" stroke="#FFFFFF" strokeWidth="7" />
            <rect x="83" y="35" width="10" height="10" rx="2" fill="#FFFFFF" />
            <rect x="24" y="72" width="32" height="32" rx="6" stroke="#FFFFFF" strokeWidth="7" />
            <rect x="35" y="83" width="10" height="10" rx="2" fill="#FFFFFF" />
            <circle cx="88" cy="88" r="19" fill="#FFFFFF" />
            <path
                d="M79 88.5L85.5 95L98 81.5"
                stroke="#2563EB"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}
