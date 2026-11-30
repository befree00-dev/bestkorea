"""수집함 '중국' 패널: 중국 사이트별·분류별 검색 링크.

운영자가 링크로 댓글 많은 한국 관련 글을 찾고, 'BestKorea로 가져오기' 버튼의 '클릭해서 고르기'로 수집함에 넣는다.
검색 주소 형식은 각 사이트 개편으로 바뀔 수 있다. 바뀌면 아래 search 의 주소만 고치면 된다. ({q} 자리에 검색어가 들어감)
"""
from urllib.parse import quote

# (분류 코드, 한국어 이름, 중국어 검색어)
CATEGORIES = [
    ("economy", "경제", "韩国 经济"),
    ("entertainment", "연예", "韩国 娱乐"),
    ("sports", "스포츠", "韩国 体育"),
    ("politics", "정치", "韩国 政治"),
    ("society", "사회", "韩国 社会"),
]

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


def search_table():
    """[(사이트, [(분류이름, 주소), ...]), ...]"""
    return [(site, [(label, search_url(site, kw)) for _, label, kw in CATEGORIES]) for site in SITES]
