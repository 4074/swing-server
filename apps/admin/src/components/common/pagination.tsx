import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function Pagination({
  page,
  totalPages,
  total,
  buildHref,
}: {
  page: number
  totalPages: number
  total: number
  buildHref: (nextPage: number) => string
}) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 text-sm text-muted-foreground">
      <div>
        共 <span className="font-medium text-foreground">{total}</span> 条记录 · 第{' '}
        <span className="font-medium text-foreground">{page}</span> / {totalPages} 页
      </div>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={buildHref(page - 1)}>
              <ChevronLeft className="size-4" />
              上一页
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            <ChevronLeft className="size-4" />
            上一页
          </Button>
        )}
        {page < totalPages ? (
          <Button variant="outline" size="sm" asChild>
            <Link href={buildHref(page + 1)}>
              下一页
              <ChevronRight className="size-4" />
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled>
            下一页
            <ChevronRight className="size-4" />
          </Button>
        )}
      </div>
    </div>
  )
}
