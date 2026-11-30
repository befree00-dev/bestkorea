"""수집함 '중국' 패널: 중국 사이트별 한국 관련 검색 링크와 오늘 가져온 개수.

운영자가 사이트마다 댓글 많은 한국 관련 글 PER_SITE 개(기본 2개, 총 20개)를 골라
'BestKorea로 가져오기' 버튼의 '클릭해서 고르기'로 수집함에 넣는다.
검색 주소 형식은 각 사이트 개편으로 바뀔 수 있다. 바뀌면 아래 search 의 주소만 고치면 된다. ({q} 자리에 검색어가 들어감)
"""
from urllib.parse import quote

KEYWORD = "韩国"  # 검색어 (분류 구분 없이 한국 관련 전체)
PER_SITE = 2  # 사이트별 하루 목표 개수

SITES = [
    dict(key="toutiao", name="今日头条", hosts=("toutiao.com",), search="https://so.toutiao.com/search?keyword={q}",
         note="기사 아래 댓글 수 확인"),
    dict(key="netease", name="网易新闻", hosts=("163.com",), search="https://www.163.com/search?keyword={q}",
         note="'跟贴' 수가 댓글 수"),
    dict(key="weibo", name="微博", hosts=("weibo.com", "weibo.cn"), search="https://s.weibo.com/weibo?q={q}&xsort=hot",
         note="로그인 필요, 인기순"),
    dict(key="xiaohongshu", name="小红书", hosts=("xiaohongshu.com",),
         search="https://www.xiaohongshu.com/search_result?keyword={q}", note="로그인 필요"),
    dict(key="douyin", name="抖音", hosts=("douyin.com",), search="https://www.douyin.com/search/{q}?type=video",
         note="로그인 권장, 댓글은 영상 옆 창"),
    dict(key="zhihu", name="知乎", hosts=("zhihu.com",), search="https://www.zhihu.com/search?type=content&q={q}",
         note="로그인 필요, 질문·답변의 댓글"),
    dict(key="hupu", name="虎扑", hosts=("hupu.com",), search="https://bbs.hupu.com/search?q={q}",
         note="스포츠·사회 게시판(步行街)"),
    dict(key="nga", name="艾泽拉斯国家地理(NGA)", hosts=("nga.cn", "ngabbs.com", "nga.178.com"),
         search="https://bbs.nga.cn/thread.php?fid=-7&key={q}", note="로그인 필요, 网事杂谈 게시판"),
    dict(key="tieba", name="百度贴吧", hosts=("tieba.baidu.com",),
         search="https://tieba.baidu.com/f/search/res?ie=utf-8&qw={q}", note="韩国吧 등 게시판 글의 댓글(回复)"),
    dict(key="douban", name="豆瓣", hosts=("douban.com",), search="https://www.douban.com/group/search?cat=1013&q={q}",
         note="소모임(小组) 토론 글"),
]


def search_url(site, keyword):
    return site["search"].replace("{q}", quote(keyword))


def site_for_host(host):
    """주소의 호스트로 중국 사이트를 찾는다 (없으면 None)."""
    host = (host or "").lower().split(":")[0]
    for site in SITES:
        if any(host == h or host.endswith("." + h) for h in site["hosts"]):
            return site
    return None


def today_counts():
    """오늘(한국 시간) 사이트별로 수집함에 가져온 개수 {사이트 key: 개수}."""
    from datetime import datetime, timedelta, timezone

    from .models import CollectedItem

    kst = timezone(timedelta(hours=9))
    midnight = datetime.now(timezone.utc).astimezone(kst).replace(hour=0, minute=0, second=0, microsecond=0)
    since = midnight.astimezone(timezone.utc).replace(tzinfo=None)
    rows = CollectedItem.query.filter(CollectedItem.source_type == "web", CollectedItem.collected_at >= since).all()
    counts = {site["key"]: 0 for site in SITES}
    names = {site["name"]: site["key"] for site in SITES}
    for row in rows:
        if row.source_name in names:
            counts[names[row.source_name]] += 1
    return counts


def search_table():
    """[(사이트, 검색 주소, 오늘 가져온 개수), ...]"""
    counts = today_counts()
    return [(site, search_url(site, KEYWORD), counts[site["key"]]) for site in SITES]
