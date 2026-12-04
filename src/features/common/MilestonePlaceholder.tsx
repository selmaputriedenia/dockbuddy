import { Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface MilestonePlaceholderProps {
  title: string;
  milestone: string;
  description: string;
  plannedFeatures: string[];
}

export function MilestonePlaceholder({
  title,
  milestone,
  description,
  plannedFeatures,
}: MilestonePlaceholderProps) {
  return (
    <Card className="max-w-3xl rounded-3xl border-2 border-teal-100 bg-gradient-to-br from-white to-teal-50/40">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Badge variant="info">{milestone}</Badge>
          <span className="text-xs font-medium text-teal-700">Segera Hadir</span>
        </div>
        <CardTitle className="mt-2 flex items-center gap-2 text-xl">
          <Sparkles className="h-5 w-5 text-amber-500" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Fitur yang Akan Tersedia:
        </p>
        <ul className="mt-2 space-y-1.5 text-sm text-slate-700 list-disc pl-5">
          {plannedFeatures.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
