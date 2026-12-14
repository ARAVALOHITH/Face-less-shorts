import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Skeleton } from '../../../components/ui/Skeleton';

export function CategoryBreakdown({ categories = [], isLoading = false }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle subtitle="Multi-category distribution in this workspace">
          Categories
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="space-y-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-2 w-full" />
              </div>
            ))}
          </div>
        ) : categories.length === 0 ? (
          <p className="text-xs text-slate-500">No categorized content yet.</p>
        ) : (
          <ul className="space-y-4">
            {categories.map((cat) => (
              <li key={cat.categoryId || cat.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 truncate">{cat.name}</span>
                  <span className="text-slate-500 tabular-nums">
                    {cat.count} items ({cat.share}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${cat.share}%`,
                      backgroundColor: cat.color || '#4f46e5',
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
