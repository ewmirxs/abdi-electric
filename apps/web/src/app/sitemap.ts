import type {MetadataRoute} from 'next';

export const dynamic = 'force-dynamic';
type Product={slug:string;updatedAt?:string};
export default async function sitemap():Promise<MetadataRoute.Sitemap>{const base=process.env.NEXT_PUBLIC_SITE_URL??'http://localhost:3000';let products:Product[]=[];try{const response=await fetch(`${process.env.API_INTERNAL_URL??'http://localhost:4000/api/v1'}/products?limit=48`,{next:{revalidate:3600}});if(response.ok)products=(await response.json()).items??[];}catch{}return [{url:base,lastModified:new Date(),changeFrequency:'weekly',priority:1},{url:`${base}/products`,lastModified:new Date(),changeFrequency:'daily',priority:.8},...products.map(product=>({url:`${base}/products/${product.slug}`,lastModified:product.updatedAt?new Date(product.updatedAt):new Date(),changeFrequency:'weekly' as const,priority:.7}))];}
