import type { Icon as PhosphorIcon, IconWeight } from "@phosphor-icons/react";
import { ArrowDownIcon as ArrowDownGlyph } from "@phosphor-icons/react/dist/csr/ArrowDown";
import { ArrowLeftIcon as ArrowLeftGlyph } from "@phosphor-icons/react/dist/csr/ArrowLeft";
import { ArrowRightIcon as ArrowRightGlyph } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { ArrowSquareOutIcon } from "@phosphor-icons/react/dist/csr/ArrowSquareOut";
import { ArrowUpIcon as ArrowUpGlyph } from "@phosphor-icons/react/dist/csr/ArrowUp";
import { BarbellIcon } from "@phosphor-icons/react/dist/csr/Barbell";
import { BellIcon as BellGlyph } from "@phosphor-icons/react/dist/csr/Bell";
import { BookOpenIcon } from "@phosphor-icons/react/dist/csr/BookOpen";
import { BusIcon } from "@phosphor-icons/react/dist/csr/Bus";
import { CalendarBlankIcon } from "@phosphor-icons/react/dist/csr/CalendarBlank";
import { CardsIcon as CardsGlyph } from "@phosphor-icons/react/dist/csr/Cards";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRightIcon } from "@phosphor-icons/react/dist/csr/CaretRight";
import { ChartBarIcon } from "@phosphor-icons/react/dist/csr/ChartBar";
import { CheckIcon as CheckGlyph } from "@phosphor-icons/react/dist/csr/Check";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { CircleIcon as CircleGlyph } from "@phosphor-icons/react/dist/csr/Circle";
import { CircleHalfIcon } from "@phosphor-icons/react/dist/csr/CircleHalf";
import { ClockIcon } from "@phosphor-icons/react/dist/csr/Clock";
import { ExamIcon as ExamGlyph } from "@phosphor-icons/react/dist/csr/Exam";
import { FileTextIcon } from "@phosphor-icons/react/dist/csr/FileText";
import { GraduationCapIcon } from "@phosphor-icons/react/dist/csr/GraduationCap";
import { HouseIcon } from "@phosphor-icons/react/dist/csr/House";
import { ListBulletsIcon } from "@phosphor-icons/react/dist/csr/ListBullets";
import { MegaphoneIcon as MegaphoneGlyph } from "@phosphor-icons/react/dist/csr/Megaphone";
import { PlusIcon as PlusGlyph } from "@phosphor-icons/react/dist/csr/Plus";
import { QuestionIcon as QuestionGlyph } from "@phosphor-icons/react/dist/csr/Question";
import { SquaresFourIcon } from "@phosphor-icons/react/dist/csr/SquaresFour";
import { TargetIcon as TargetGlyph } from "@phosphor-icons/react/dist/csr/Target";
import { TimerIcon } from "@phosphor-icons/react/dist/csr/Timer";
import { TrashIcon as TrashGlyph } from "@phosphor-icons/react/dist/csr/Trash";
import { TrophyIcon } from "@phosphor-icons/react/dist/csr/Trophy";
import { UserIcon as UserGlyph } from "@phosphor-icons/react/dist/csr/User";
import { UsersThreeIcon } from "@phosphor-icons/react/dist/csr/UsersThree";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import type { ReactNode } from "react";

/* Every icon in the app is a Phosphor icon (phosphoricons.com, MIT), named here by what it means in the app.
   Each one is imported from its own file so the dev server doesn't load all of Phosphor. */

export type AppIcon = (props: { className?: string; weight?: IconWeight }) => ReactNode;

function appIcon(Glyph: PhosphorIcon, defaultWeight: IconWeight = "regular"): AppIcon {
  return function AppIconGlyph({ className = "h-6 w-6", weight = defaultWeight }) {
    return <Glyph aria-hidden weight={weight} className={className} />;
  };
}

// Pages
export const HomeIcon = appIcon(HouseIcon);
export const BookIcon = appIcon(BookOpenIcon);
export const GridIcon = appIcon(SquaresFourIcon);
export const CardsIcon = appIcon(CardsGlyph);
export const CalendarIcon = appIcon(CalendarBlankIcon);
export const ChartIcon = appIcon(ChartBarIcon);
export const MegaphoneIcon = appIcon(MegaphoneGlyph);
export const TeamIcon = appIcon(UsersThreeIcon);
export const BellIcon = appIcon(BellGlyph);

// Activities, drawn solid: they are small and have to read at a glance on the calendar
export const ClassIcon = appIcon(GraduationCapIcon, "fill");
export const TrainingIcon = appIcon(BarbellIcon, "fill");
export const GameIcon = appIcon(TrophyIcon, "fill");
export const ExamIcon = appIcon(ExamGlyph, "fill");
export const TravelIcon = appIcon(BusIcon, "fill");
export const OtherIcon = appIcon(ClockIcon, "fill");
export const StudyIcon = appIcon(BookOpenIcon, "fill");
export const DeadlineIcon = appIcon(FileTextIcon, "fill");
export const ReviewIcon = appIcon(CardsGlyph, "fill");

// Facts
export const UserIcon = appIcon(UserGlyph);
export const CheckIcon = appIcon(CheckCircleIcon);
export const ListIcon = appIcon(ListBulletsIcon);
export const QuestionIcon = appIcon(QuestionGlyph);
export const FileIcon = appIcon(FileTextIcon);
export const TargetIcon = appIcon(TargetGlyph);
export const StopwatchIcon = appIcon(TimerIcon);

// Topic status; "mastered" is CheckIcon, filled
export const CircleIcon = appIcon(CircleGlyph);
export const HalfCircleIcon = appIcon(CircleHalfIcon, "fill");

// Controls, drawn bold to match the button text beside them
export const TickIcon = appIcon(CheckGlyph, "bold");
export const CloseIcon = appIcon(XIcon, "bold");
export const PlusIcon = appIcon(PlusGlyph, "bold");
export const ArrowUpIcon = appIcon(ArrowUpGlyph, "bold");
export const ArrowDownIcon = appIcon(ArrowDownGlyph, "bold");
export const ArrowLeftIcon = appIcon(ArrowLeftGlyph, "bold");
export const ArrowRightIcon = appIcon(ArrowRightGlyph, "bold");
export const ChevronLeftIcon = appIcon(CaretLeftIcon, "bold");
export const ChevronRightIcon = appIcon(CaretRightIcon, "bold");
export const TrashIcon = appIcon(TrashGlyph);
export const ExternalIcon = appIcon(ArrowSquareOutIcon);
