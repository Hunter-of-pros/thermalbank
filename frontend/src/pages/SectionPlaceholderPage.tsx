import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/primitives";

interface SectionPlaceholderPageProps {
  title: string;
  description: string;
  endpointHint: string;
}

export function SectionPlaceholderPage({
  title,
  description,
  endpointHint,
}: SectionPlaceholderPageProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Badge tone="neutral">{endpointHint}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{title} Workspace</CardTitle>
          <CardDescription>
            Module shell ready for API integration in the next stage.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/60 p-10 text-center text-sm text-muted-foreground">
            {title} views and controls will be mounted here.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
