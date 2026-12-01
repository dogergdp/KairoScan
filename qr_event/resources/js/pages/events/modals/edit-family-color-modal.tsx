import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import type { Attendee } from '../types';

type EditFamilyColorModalProps = {
    open: boolean;
    attendee: Attendee | null;
    familyColor: string;
    onFamilyColorChange: (value: string) => void;
    onClose: () => void;
    onSave: () => void;
};

export default function EditFamilyColorModal({
    open,
    attendee,
    familyColor,
    onFamilyColorChange,
    onClose,
    onSave,
}: EditFamilyColorModalProps) {
    return (
        <Dialog
            open={open && Boolean(attendee)}
            onOpenChange={(isOpen) => {
                if (!isOpen) onClose();
            }}
        >
            <DialogContent className="sm:max-w-md">
                {attendee && (
                    <>
                        <DialogHeader>
                            <DialogTitle>Edit Team Color</DialogTitle>
                            <DialogDescription>
                                {attendee.first_name} {attendee.last_name}{' '}
                                <span className="font-mono text-xs text-primary">({attendee.ticket_code})</span>
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-2 py-2">
                            <Label htmlFor="team_color_select">Team Color</Label>
                            <select
                                id="team_color_select"
                                value={familyColor || 'none'}
                                onChange={(e) => onFamilyColorChange(e.target.value)}
                                className="flex h-10 w-full rounded-lg border-0 bg-muted/60 px-3.5 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                                <option value="none">None</option>
                                <option value="blue">Blue</option>
                                <option value="green">Green</option>
                                <option value="red">Red</option>
                                <option value="yellow">Yellow</option>
                            </select>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button type="button" variant="secondary" onClick={onClose}>
                                Cancel
                            </Button>
                            <Button type="button" onClick={onSave}>
                                Save
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
