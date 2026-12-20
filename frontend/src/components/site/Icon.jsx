import {
  HeartHandshake, Scale, Sprout, Rocket, Languages, MousePointerClick, Calculator, FileText, Landmark,
  Baby, Laptop, Coffee, CalendarDays, Briefcase, HandHeart, Building2, Users, GraduationCap, Globe2,
  MessagesSquare, Compass, Sparkles, Ear, Info, Signpost, Eye, Mic, Mail, Video, FolderOpen, Smartphone, DoorOpen, Search, ClipboardList,
} from "lucide-react";

const ICONS = {
  HeartHandshake, Scale, Sprout, Rocket, Languages, MousePointerClick, Calculator, FileText, Landmark,
  Baby, Laptop, Coffee, CalendarDays, Briefcase, HandHeart, Building2, Users, GraduationCap, Globe2,
  MessagesSquare, Compass, Sparkles, Ear, Info, Signpost, Eye, Mic, Mail, Video, FolderOpen, Smartphone, DoorOpen, Search, ClipboardList,
};

export const ICON_NAMES = Object.keys(ICONS);

export function Icon({ name, ...props }) {
  const C = ICONS[name] || FileText;
  return <C {...props} />;
}
