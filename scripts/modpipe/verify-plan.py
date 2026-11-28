"""Check task identities, prerequisites, and program mappings in a plan directory."""

import argparse
import json
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dispatch', type=Path, help='Task dispatch JSON')
    parser.add_argument('--mapping', type=Path, help='Optional program task map JSON')
    args = parser.parse_args()
    tasks = json.loads(args.dispatch.read_text(encoding='utf-8'))['tasks']
    by_id = {task['id']: task for task in tasks}
    if len(by_id) != len(tasks):
        raise ValueError('Duplicate task IDs')
    visited = set()
    active = set()

    def visit(task_id):
        if task_id in active:
            raise ValueError(f'Circular prerequisite at {task_id}')
        if task_id in visited:
            return
        if task_id not in by_id:
            raise ValueError(f'Missing prerequisite {task_id}')
        active.add(task_id)
        for dependency in by_id[task_id]['dependsOn']:
            visit(dependency)
        active.remove(task_id)
        visited.add(task_id)

    for task_id in by_id:
        visit(task_id)
    count = 0
    if args.mapping:
        rows = json.loads(args.mapping.read_text(encoding='utf-8'))['tasks']
        ids = [row['programTaskId'] for row in rows]
        if len(set(ids)) != len(ids):
            raise ValueError('Duplicate program task IDs')
        for row in rows:
            if not row['planTaskIds'] or not set(row['planTaskIds']) <= by_id.keys():
                raise ValueError(f'Invalid mapping for {row["programTaskId"]}')
        count = len(rows)
    print(json.dumps({'tasks': len(tasks), 'mappedProgramTasks': count, 'status': 'pass'}))


if __name__ == '__main__':
    main()
