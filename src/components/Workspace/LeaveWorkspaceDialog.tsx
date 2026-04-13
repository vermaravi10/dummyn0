"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useRef, useState, useMemo } from "react";
import { createPortal } from "react-dom";

interface WorkspaceMember {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  role: string;
}

interface LeaveWorkspaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceName: string;
  onConfirm: () => void;
  memberCount?: number;
  workspaceMembers?: WorkspaceMember[];
}

// Dummy users data
const dummyWorkspaceMembers: WorkspaceMember[] = [
  {
    id: "1",
    name: "Autumn Philips",
    email: "autumnphilips@email.com",
    role: "Editor",
  },
  {
    id: "2",
    name: "John Doe",
    email: "johndoe@email.com",
    role: "Admin",
  },
  {
    id: "3",
    name: "Sarah Smith",
    email: "sarahsmith@email.com",
    role: "Viewer",
  },
  {
    id: "4",
    name: "Autumn Philips",
    email: "autumnphilips@email.com",
    role: "Editor",
  },
  {
    id: "5",
    name: "John Doe",
    email: "johndoe@email.com",
    role: "Admin",
  },
  {
    id: "6",
    name: "Sarah Smith",
    email: "sarahsmith@email.com",
    role: "Viewer",
  },
  {
    id: "7",
    name: "Autumn Philips",
    email: "autumnphilips@email.com",
    role: "Editor",
  },
  {
    id: "8",
    name: "John Doe",
    email: "johndoe@email.com",
    role: "Admin",
  },
  {
    id: "9",
    name: "Sarah Smith",
    email: "sarahsmith@email.com",
    role: "Viewer",
  },
  {
    id: "10",
    name: "Autumn Philips",
    email: "autumnphilips@email.com",
    role: "Editor",
  },
  {
    id: "11",
    name: "John Doe",
    email: "johndoe@email.com",
    role: "Admin",
  },
  {
    id: "12",
    name: "Sarah Smith",
    email: "sarahsmith@email.com",
    role: "Viewer",
  },
];

type Step = "considerations" | "selectOwner" | "confirmation";

export function LeaveWorkspaceDialog({
  open,
  onOpenChange,
  workspaceName,
  onConfirm,
  memberCount,
  workspaceMembers,
}: LeaveWorkspaceDialogProps) {
  const [currentStep, setCurrentStep] = useState<Step>("considerations");
  const [selectedOwner, setSelectedOwner] = useState<WorkspaceMember | null>(
    null
  );
  console.log("ðŸš€ ~ LeaveWorkspaceDialog ~ selectedOwner:", selectedOwner);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
    maxHeight: 0,
  });
  const inputRef = useRef<HTMLInputElement>(null);

  // Determine if user is solo owner
  // Check memberCount first, then fallback to workspaceMembers length
  const isSoloOwner = useMemo(() => {
    if (memberCount !== undefined) {
      return memberCount === 1;
    }
    if (workspaceMembers && Array.isArray(workspaceMembers)) {
      return workspaceMembers.length === 1;
    }
    // Fallback to dummy data check (for development)
    return dummyWorkspaceMembers.length === 1;
  }, [memberCount, workspaceMembers]);

  // Use provided members or fallback to dummy data
  const membersToUse = useMemo(() => {
    return workspaceMembers &&
      Array.isArray(workspaceMembers) &&
      workspaceMembers?.length > 0
      ? workspaceMembers
      : dummyWorkspaceMembers;
  }, [workspaceMembers]);

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setCurrentStep("considerations");
      setSelectedOwner(null);
      setSearchQuery("");
      setIsDropdownOpen(false);
    }
  }, [open]);

  // Calculate dropdown position and max height
  useEffect(() => {
    const updatePosition = () => {
      if (isDropdownOpen && inputRef.current) {
        const rect = inputRef.current.getBoundingClientRect();
        const dropdownTop = rect.bottom + window.scrollY + 4;
        const screenBottom = window.innerHeight + window.scrollY;
        const distanceToBottom = screenBottom - dropdownTop;
        // Max height is half the distance to bottom of screen
        const maxHeight = Math.max(200, distanceToBottom / 2);

        setDropdownPosition({
          top: dropdownTop,
          left: rect.left + window.scrollX,
          width: rect.width,
          maxHeight: maxHeight,
        });
      }
    };

    if (isDropdownOpen) {
      updatePosition();
      window.addEventListener("scroll", updatePosition, true);
      window.addEventListener("resize", updatePosition);

      return () => {
        window.removeEventListener("scroll", updatePosition, true);
        window.removeEventListener("resize", updatePosition);
      };
    }
  }, [isDropdownOpen, searchQuery]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event?.target as HTMLElement;
      // Don't close if clicking inside the dropdown portal
      if (
        isDropdownOpen &&
        !target?.closest(".dropdown-container") &&
        !target?.closest(".dropdown-portal") &&
        !target?.closest("input") &&
        !target?.closest('[class*="dropdown-portal"]')
      ) {
        setIsDropdownOpen(false);
      }
    };

    if (isDropdownOpen) {
      // Use a small delay to prevent immediate closing when opening
      const timeoutId = setTimeout(() => {
        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("touchstart", handleClickOutside, {
          passive: true,
        });
      }, 100);

      return () => {
        clearTimeout(timeoutId);
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("touchstart", handleClickOutside);
      };
    }
  }, [isDropdownOpen]);

  const filteredMembers =
    searchQuery?.trim() === ""
      ? membersToUse
      : membersToUse?.filter(
          (member: WorkspaceMember) =>
            member?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            member?.email?.toLowerCase().includes(searchQuery.toLowerCase())
        );

  const handleProceed = () => {
    setCurrentStep("selectOwner");
  };

  const handleOwnerSelect = (member: any) => {
    setSelectedOwner(member);
    setSearchQuery(member?.name || "");
    setIsDropdownOpen(false);
  };

  const handleChangeOwnership = () => {
    if (selectedOwner) {
      setCurrentStep("confirmation");
    }
  };

  const handleFinalLeave = () => {
    onConfirm();
    onOpenChange(false);
  };

  const handleClose = () => {
    onOpenChange(false);
  };

  const handleSoloOwnerClose = () => {
    onOpenChange(false);
  };

  // Render solo owner modal
  const renderSoloOwnerModal = () => {
    return (
      <div className="px-6 pb-6 space-y-4">
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[var(--n0-text-primary)]">
            As a solo owner
          </h3>
          <p className="text-sm text-[var(--n0-text-primary)]">
            You can't leave yet because you're the solo owner.
          </p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-3 justify-end pt-2">
          <Button
            variant="secondary"
            onClick={handleSoloOwnerClose}
            className="w-full sm:w-auto border-[var(--n0-border-primary)] bg-white hover:bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
          >
            Ok, Got it!
          </Button>
        </div>
      </div>
    );
  };

  const renderStep = () => {
    switch (currentStep) {
      case "considerations":
        return (
          <div className="px-6 pb-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--n0-text-primary)] mb-3">
                Things you need to consider
              </h3>
              <ul className="space-y-2 pl-4 list-disc list-outside text-sm text-[var(--n0-text-primary)]">
                <li>
                  You will lose access to all of workspace projects & data.
                </li>
                <li>A new invite will be needed to rejoin.</li>
              </ul>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3 justify-end pt-2">
              <Button
                variant="secondary"
                onClick={handleClose}
                className="w-full sm:w-auto border-[var(--n0-border-primary)] bg-white hover:bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
              >
                Cancel
              </Button>
              <Button
                onClick={handleProceed}
                className="w-full sm:w-auto bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] text-white"
              >
                Proceed
              </Button>
            </div>
          </div>
        );

      case "selectOwner":
        return (
          <div className="px-6 pb-6 space-y-4">
            <div className="space-y-3">
              <label className="text-sm font-medium text-[var(--n0-text-primary)]">
                Choose Owner
              </label>

              <div className="relative dropdown-container">
                {selectedOwner ? (
                  <div
                    className="relative cursor-pointer w-full"
                    onClick={() => {
                      setSelectedOwner(null);
                      setSearchQuery("");
                      setIsDropdownOpen(true);
                    }}
                  >
                    <div className="w-full h-11 border border-[var(--n0-border-primary)] rounded-md px-3 flex items-center gap-2 bg-white">
                      <div className="w-6 h-6 rounded-full bg-[#435260] flex items-center justify-center text-white text-xs font-medium flex-shrink-0">
                        {selectedOwner?.name?.charAt(0)}
                      </div>
                      <span className="text-sm text-[var(--n0-text-primary)] flex-1">
                        {selectedOwner?.name}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOwner(null);
                          setSearchQuery("");
                          setIsDropdownOpen(true);
                        }}
                        className="p-1 hover:bg-[var(--n0-bg-hover)] rounded"
                      >
                        <X className="w-3 h-3 text-[var(--n0-text-secondary)]" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="relative w-full">
                    <Input
                      ref={inputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e?.target?.value || "");
                        setIsDropdownOpen(true);
                      }}
                      onFocus={() => {
                        setIsDropdownOpen(true);
                      }}
                      onClick={() => {
                        setIsDropdownOpen(true);
                      }}
                      placeholder="Search by name"
                      className="w-full h-11 border-[var(--n0-border-primary)] focus-visible:ring-2 focus-visible:ring-[#435260] focus-visible:border-[#435260] text-sm pl-10 pr-10"
                    />
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--n0-text-secondary)] pointer-events-none z-10" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsDropdownOpen(!isDropdownOpen);
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 z-10"
                    >
                      <ChevronDown
                        className={cn(
                          "w-4 h-4 text-[var(--n0-text-secondary)] transition-transform",
                          isDropdownOpen && "rotate-180"
                        )}
                      />
                    </button>
                  </div>
                )}

                {isDropdownOpen &&
                  typeof window !== "undefined" &&
                  createPortal(
                    <div
                      className="dropdown-portal fixed bg-white border border-[var(--n0-border-primary)] rounded-md shadow-lg flex flex-col"
                      style={{
                        top: `${dropdownPosition?.top}px`,
                        left: `${dropdownPosition?.left}px`,
                        width: `${dropdownPosition?.width}px`,
                        maxHeight: `${dropdownPosition?.maxHeight}px`,
                        zIndex: 10000,
                        pointerEvents: "auto",
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                      }}
                      onTouchStart={(e) => {
                        e.stopPropagation();
                      }}
                    >
                      {filteredMembers?.length > 0 ? (
                        <div
                          className="p-1 overflow-y-scroll overscroll-contain"
                          style={{
                            maxHeight: `${dropdownPosition?.maxHeight}px`,
                            height: `${Math.min(
                              dropdownPosition?.maxHeight || 300,
                              filteredMembers.length * 60 + 8
                            )}px`,
                            scrollBehavior: "smooth",
                            WebkitOverflowScrolling: "touch" as any,
                            touchAction: "pan-y",
                            overscrollBehavior: "contain",
                            WebkitTouchCallout: "none",
                            position: "relative",
                          }}
                          onWheel={(e) => {
                            e.stopPropagation();
                          }}
                          onTouchStart={(e) => {
                            e.stopPropagation();
                          }}
                          onTouchMove={(e) => {
                            e.stopPropagation();
                          }}
                        >
                          {filteredMembers?.map((member) => (
                            <div
                              key={member?.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                handleOwnerSelect(member);
                              }}
                              onTouchEnd={(e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                handleOwnerSelect(member);
                              }}
                              className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-[var(--n0-bg-hover)] active:bg-[#E5E7EB] rounded-md transition-colors touch-manipulation"
                              style={{
                                WebkitTapHighlightColor: "transparent",
                                touchAction: "manipulation",
                              }}
                            >
                              <div className="w-8 h-8 rounded-full bg-[#435260] flex items-center justify-center text-white text-xs font-medium flex-shrink-0">
                                {member?.name?.charAt(0)}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-[var(--n0-text-primary)] truncate">
                                  {member?.name}
                                </p>
                                <p className="text-xs text-[var(--n0-text-secondary)] truncate">
                                  {member?.email}
                                </p>
                              </div>
                              <Badge
                                variant="outline"
                                className="ml-auto bg-[var(--n0-bg-hover)] border-[var(--n0-border-primary)] text-[var(--n0-text-primary)] text-xs px-2 py-0.5"
                              >
                                {member?.role}
                              </Badge>
                              {selectedOwner &&
                                selectedOwner?.id === member?.id && (
                                  <Check className="w-4 h-4 text-[var(--n0-text-strong)] ml-2" />
                                )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="px-3 py-2 text-sm text-[var(--n0-text-secondary)] text-center">
                          No members found
                        </div>
                      )}
                    </div>,
                    document.body
                  )}
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-3 justify-end pt-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setCurrentStep("considerations");
                  setSelectedOwner(null);
                  setSearchQuery("");
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleChangeOwnership}
                // disabled={!selectedOwner}
              >
                Change Ownership
              </Button>
            </div>
          </div>
        );

      case "confirmation":
        return (
          <div className="px-6 pb-6 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[var(--n0-text-primary)] mb-3">
                Things you need to consider
              </h3>
              <ul className="space-y-2 pl-4 list-disc list-outside text-sm text-[var(--n0-text-primary)]">
                <li>
                  You will lose access to all of workspace projects & data.
                </li>
                <li>A new invite will be needed to rejoin.</li>
              </ul>
            </div>

            {selectedOwner && (
              <div>
                <p className="text-sm font-semibold text-[var(--n0-text-primary)] mb-3">
                  The New owner for {workspaceName} will be
                </p>
                <div className="p-3 bg-white border border-[var(--n0-border-primary)] rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#435260] flex items-center justify-center text-white text-sm font-medium flex-shrink-0">
                      {selectedOwner?.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--n0-text-primary)] truncate">
                        {selectedOwner?.name}
                      </p>
                      <p className="text-xs text-[var(--n0-text-secondary)] truncate">
                        {selectedOwner?.email}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-3 justify-end pt-2">
              <Button
                variant="secondary"
                onClick={() => setCurrentStep("selectOwner")}
                className="w-full sm:w-auto border-[var(--n0-border-primary)] bg-white hover:bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
              >
                Cancel
              </Button>
              <Button
                variant="delete"
                onClick={handleFinalLeave}
                className="w-full sm:w-auto"
              >
                Leave Workspace
              </Button>
            </div>
          </div>
        );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-black/80 z-[1110]"
        className={cn(
          "max-w-md w-[calc(100%-2rem)] z-[1110] p-0 !rounded-[24px] bg-white border border-[var(--n0-border-primary)] shadow-2xl overflow-hidden flex flex-col",
          "fixed left-[50%] top-[50%] translate-x-[-50%] translate-y-[-50%]",
          "max-h-[90vh] overflow-y-auto"
        )}
      >
        <DialogHeader className="px-6 pt-6 ">
          <DialogTitle className="text-lg font-semibold text-[var(--n0-text-primary)] text-left">
            Leave Workspace
          </DialogTitle>
        </DialogHeader>

        {/* Close button */}
        <div className="absolute top-4 right-4 z-10">
          <button
            onClick={isSoloOwner ? handleSoloOwnerClose : handleClose}
            className="p-2 hover:bg-[var(--n0-bg-hover)] rounded-lg transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-[var(--n0-text-primary)]" />
          </button>
        </div>

        {isSoloOwner ? renderSoloOwnerModal() : renderStep()}
      </DialogContent>
    </Dialog>
  );
}

