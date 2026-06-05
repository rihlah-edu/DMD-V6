import { db } from '@/lib/db'
import { NextResponse } from 'next/server'

// GET dashboard stats
export async function GET() {
  try {
    const totalStudents = await db.student.count()
    const activeStudents = await db.student.count({
      where: { status: 'active' },
    })
    const inactiveStudents = await db.student.count({
      where: { status: 'inactive' },
    })

    // Get class-wise count
    const classCounts = await db.student.groupBy({
      by: ['className'],
      _count: {
        id: true,
      },
      orderBy: {
        className: 'asc',
      },
    })

    const classWise = classCounts.map(c => ({
      className: c.className,
      count: c._count.id,
    }))

    return NextResponse.json({
      totalStudents,
      activeStudents,
      inactiveStudents,
      classWise,
    })
  } catch (error) {
    console.error('Error fetching stats:', error)
    return NextResponse.json({ error: 'اعدادوشمار حاصل کرنے میں مسئلہ' }, { status: 500 })
  }
}
