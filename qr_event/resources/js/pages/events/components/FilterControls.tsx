import { FilterButton } from './FilterButton';

type FilterOption = 'all' | 'yes' | 'no';

interface FilterControlsProps {
    isPaidEvent?: boolean;
    paidFilter: FilterOption;
    walkInFilter: FilterOption;
    onPaidChange: (value: FilterOption) => void;
    onWalkInChange: (value: FilterOption) => void;
    onResetFilters: () => void;
}

export function FilterControls({
    isPaidEvent = false,
    paidFilter,
    walkInFilter,
    onPaidChange,
    onWalkInChange,
    onResetFilters,
}: FilterControlsProps) {
    return (
        <div className="rounded-2xl bg-background/70 p-3 dark:bg-muted/40">
            <div className="flex flex-wrap items-center gap-4">
                {isPaidEvent && (
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-muted-foreground">Paid:</span>
                        <div className="inline-flex rounded-full bg-muted p-1">
                            <FilterButton label="All" isActive={paidFilter === 'all'} onClick={() => onPaidChange('all')} />
                            <FilterButton label="Paid" isActive={paidFilter === 'yes'} onClick={() => onPaidChange('yes')} />
                            <FilterButton label="Unpaid" isActive={paidFilter === 'no'} onClick={() => onPaidChange('no')} />
                        </div>
                    </div>
                )}

                <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">Walk-in:</span>
                    <div className="inline-flex rounded-full bg-muted p-1">
                        <FilterButton label="All" isActive={walkInFilter === 'all'} onClick={() => onWalkInChange('all')} />
                        <FilterButton label="Walk-in" isActive={walkInFilter === 'yes'} onClick={() => onWalkInChange('yes')} />
                        <FilterButton label="Pre-Reg" isActive={walkInFilter === 'no'} onClick={() => onWalkInChange('no')} />
                    </div>
                </div>

                <div className="ml-auto flex items-center gap-2">
                    <button
                        type="button"
                        onClick={onResetFilters}
                        className="rounded-full bg-muted px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                        Reset
                    </button>
                </div>
            </div>
        </div>
    );
}
