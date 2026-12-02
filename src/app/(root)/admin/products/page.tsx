import Link from 'next/link'
import { Pencil } from 'lucide-react'

import { getAllProducts } from '@/server-functions'
import { formatCurrency } from '@/utils/formatCurrency'
import { formatId } from '@/utils/formatId'
import {
  Button,
  Page,
  PageContainer,
  Title,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components'
import { ServerPagination } from '@/components/ServerPagination'
import { DeleteProductDialog } from './DeleteProductDialog'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Admin Products',
  description: 'The Admin Products Page'
}

type PageAdminProductsProps = {
  searchParams: Promise<{
    page: string
    query: string
    category: string
  }>
}

/* ========================================================================
                            PageAdminProducts
======================================================================== */

export const instant = false

const PageAdminProducts = async (props: PageAdminProductsProps) => {
  // # Here we should ask AI what's the best practice for validating the searchParm.
  // # In theory, someone could still pass in 'abc123'
  const { page = '1', query = '', category = '' } = await props.searchParams
  const pageAsNumber = Number(page)

  const {
    data,
    // message,
    success
  } = await getAllProducts({
    //  limit: 1, // Defaults to Infinity
    query: query,
    page: pageAsNumber,
    category
  })

  /* ======================
          return
  ====================== */

  const renderProducts = () => {
    if (success !== true || data === null) {
      // # return <Alert />
      return null
    }

    const { products, pages } = data
    const pagination = pages > 1 && <ServerPagination page={pageAsNumber} pages={pages} />

    return (
      <>
        <Table tableContainerClassName='rounded-lg'>
          <TableHeader>
            <TableRow className='*:whitespace-nowrap'>
              <TableHead>ID</TableHead>
              <TableHead>NAME</TableHead>
              <TableHead>PRICE</TableHead>
              <TableHead>CATEGORY</TableHead>
              <TableHead>STOCK</TableHead>
              <TableHead>RATING</TableHead>
              <TableHead>ACTIONS</TableHead>
            </TableRow>
          </TableHeader>

          {products.length === 0 ? (
            <TableBody>
              <TableRow className='*:whitespace-nowrap'>
                <TableCell colSpan={7}>
                  {/* Or: No Orders found for this view... */}
                  <div className='flex justify-center py-4'>No Orders found...</div>
                </TableCell>
              </TableRow>
            </TableBody>
          ) : (
            <TableBody>
              {products.map((product) => (
                <TableRow key={product.id} className='*:whitespace-nowrap'>
                  <TableCell title={product.id}>{formatId(product.id)}</TableCell>
                  <TableCell>{product.name}</TableCell>
                  <TableCell>{formatCurrency(product.price)}</TableCell>
                  <TableCell>{product.category}</TableCell>
                  <TableCell>{product.stock}</TableCell>
                  <TableCell>{product.rating}</TableCell>

                  <TableCell className='flex gap-1'>
                    <Button asChild leftSection={<Pencil />} size='xs' variant='info'>
                      <Link href={`/admin/products/${product.id}`}>Edit</Link>
                    </Button>
                    {/* ⚠️ This is probably a feature you don't want in a production app.
                    Not even admins should be allowed to delete products. From a business
                    perspective that could be bad. Instead, mark the product as archived,
                    or move it to a archived_products table. */}
                    <DeleteProductDialog deleteId={product.id} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          )}
        </Table>

        {pagination}
      </>
    )
  }

  /* ======================
      renderControls()
  ====================== */

  const renderControls = () => {
    return (
      <div className='mb-2 flex flex-wrap items-center justify-between'>
        {query && (
          <div className='text-sm'>
            Filter: <span className='italic'>{query}</span>
          </div>
        )}

        <div className='ml-auto flex flex-wrap items-center gap-2'>
          {query && (
            <Button size='xs' asChild>
              <Link href='/admin/products'>Remove Filter</Link>
            </Button>
          )}

          <Button asChild size='xs'>
            <Link href='/admin/products/create'>Create Product</Link>
          </Button>
        </div>
      </div>
    )
  }

  /* ======================
          return
  ====================== */

  return (
    <Page>
      <PageContainer>
        <Title
          as='h2'
          style={{
            marginBottom: 50,
            textAlign: 'center'
          }}
        >
          PRODUCTS (ADMIN)
        </Title>

        {renderControls()}
        {renderProducts()}
      </PageContainer>
    </Page>
  )
}

export default PageAdminProducts
