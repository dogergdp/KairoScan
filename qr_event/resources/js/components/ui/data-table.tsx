import * as React from 'react';
import { cn } from '@/lib/utils';

export function DataTableContainer({
    className,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={cn(
                'overflow-x-auto rounded-2xl bg-muted/40 dark:bg-card',
                className,
            )}
            {...props}
        />
    );
}

export function DataTable({
    className,
    ...props
}: React.TableHTMLAttributes<HTMLTableElement>) {
    return (
        <table
            className={cn('w-full min-w-full border-collapse text-sm', className)}
            {...props}
        />
    );
}

export function DataTableHeader({
    className,
    ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
    return (
        <thead
            className={cn(
                'border-b border-border/60 bg-muted/60 dark:bg-muted/40',
                className,
            )}
            {...props}
        />
    );
}

export function DataTableHead({
    className,
    ...props
}: React.ThHTMLAttributes<HTMLTableCellElement>) {
    return (
        <th
            className={cn(
                'whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground',
                className,
            )}
            {...props}
        />
    );
}

export function DataTableBody({
    className,
    ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
    return <tbody className={cn(className)} {...props} />;
}

export function DataTableRow({
    className,
    ...props
}: React.HTMLAttributes<HTMLTableRowElement>) {
    return (
        <tr
            className={cn(
                'group border-b border-border/40 transition-colors last:border-b-0 hover:bg-background/60 dark:hover:bg-muted/40',
                className,
            )}
            {...props}
        />
    );
}

export function DataTableCell({
    className,
    ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
    return (
        <td
            className={cn('px-4 py-3.5 text-sm text-foreground', className)}
            {...props}
        />
    );
}

export function DataTableEmpty({
    className,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            className={cn(
                'p-8 text-center text-sm text-muted-foreground',
                className,
            )}
            {...props}
        />
    );
}
